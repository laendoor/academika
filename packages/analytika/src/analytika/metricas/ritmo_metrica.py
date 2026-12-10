from collections import defaultdict
from itertools import accumulate
from typing import Any

from sqlalchemy.ext.asyncio import AsyncSession

from analytika.base import MetricaBase, MetricaResult, Param
from analytika.errors import MetricaNotFoundError
from analytika.metricas.desercion_metrica import plan_completo
from analytika.notas import APROBADAS, APROBADO, DESAPROBADO, PROMOCIONADO, clasificar_nota
from analytika.planes import ELECTIVE_REQUIREMENTS, PlanCourse, expected_series
from analytika.services import AlumnoService, CarreraService, CursadaService, PlanDeEstudioService
from analytika.utils.fechas import indice_periodo, periodo_cursada, periodo_de_indice
from analytika.utils.numeros import porcentaje
from analytika.utils.params import param_list, require_param

# Cursadas the student sat through: an equivalencia was not cursada, a pending grade is not resolved yet.
_CURSADAS = frozenset({PROMOCIONADO, APROBADO, DESAPROBADO})
MAX_ALUMNOS = 500


def serie_ritmo(cursadas: list[tuple[int, str]], fin: int, esperadas: list[int]) -> list[dict[str, Any]]:
    """Per cuatrimestre from the student's first one to `fin` (included): aprobadas, cursadas, eficiencia, the plan.

    `cursadas` are `(periodo index, estado)`; a cuatrimestre without any counts as 0, so a pause shows.
    `esperadas[k]` is what the plan expects passed by its (k+1)-th cuatrimestre; past its end, the plan is done.
    """
    if not cursadas:
        return []
    por_periodo: dict[int, list[str]] = defaultdict(list)
    for indice, estado in cursadas:
        por_periodo[indice].append(estado)
    inicio = min(por_periodo)
    plan = list(accumulate(esperadas))
    filas, acumuladas = [], 0
    for n, indice in enumerate(range(inicio, fin + 1), start=1):
        estados = por_periodo.get(indice, [])
        aprobadas = sum(e in APROBADAS for e in estados)
        cursadas_n = sum(e in _CURSADAS for e in estados)
        acumuladas += aprobadas
        filas.append(
            {
                "periodo": periodo_de_indice(indice),
                "n": n,
                "aprobadas": aprobadas,
                "cursadas": cursadas_n,
                "desaprobadas": sum(e == DESAPROBADO for e in estados),
                # Of what they sat through: equivalencias count toward ritmo, not toward eficiencia.
                "eficiencia": porcentaje(sum(e in (PROMOCIONADO, APROBADO) for e in estados), cursadas_n),
                "acumuladas": acumuladas,
                "esperadas": plan[min(n, len(plan)) - 1] if plan else None,
            }
        )
    return filas


def egreso(aprobadas: list[tuple[int, Any]], materias: list[Any]) -> int | None:
    """Index of the cuatrimestre whose `aprobadas`, `(periodo index, materia_id)`, complete the plan; None if none."""
    hechas: set[Any] = set()
    for indice, materia_id in sorted(aprobadas):
        hechas.add(materia_id)
        if plan_completo(materias, hechas, ELECTIVE_REQUIREMENTS):
            return indice
    return None


class RitmoMetrica(MetricaBase):
    """Ritmo y eficiencia por cuatrimestre de uno o más alumnos, contra lo que espera su plan."""

    key = "ritmo"
    name = "Ritmo y eficiencia"
    description = (
        "Por cuatrimestre, desde el primero de cada alumno hasta el último importado: materias aprobadas (ritmo),"
        " aprobadas sobre cursadas (eficiencia) y aprobadas acumuladas contra las que espera el plan."
    )
    params = (
        Param("carrera", required=True, source="carreras"),
        Param("alu", required=True, source="alumnos", multiple=True, max_values=MAX_ALUMNOS),
    )

    async def run(self, session: AsyncSession, params: dict[str, Any]) -> MetricaResult:
        codigo = require_param(params, "carrera")
        require_param(params, "alu")
        dnis = set(param_list(params, "alu", MAX_ALUMNOS))
        carrera = await CarreraService(session).find_by_codigo(codigo)
        if carrera is None:
            raise MetricaNotFoundError(f"carrera no encontrada: {codigo}")
        # ponytail: loads the whole carrera's population to pick a few; a dni filter in the query if it gets slow.
        alumnos = [a for a in await AlumnoService(session).poblacion(carrera.id) if a.dni in dnis]
        if not alumnos:
            pedidos = next(iter(dnis)) if len(dnis) == 1 else f"ninguno de los {len(dnis)} DNI pedidos"
            raise MetricaNotFoundError(f"alumno no encontrado en {codigo}: {pedidos}")

        cursadas = CursadaService(session)
        # Per carrera, like Deserción (D1 of #52): the series ends at the carrera's last imported cuatrimestre.
        periodos = await cursadas.periodos_importados(carrera.id)
        if not periodos:
            return []  # alumnos and planes imported, cursadas not yet
        fin = max(indice_periodo(periodo_cursada(a, c)) for a, c in periodos)
        por_alumno: dict[Any, list[tuple[int, str]]] = defaultdict(list)
        aprobadas: dict[Any, list[tuple[int, Any]]] = defaultdict(list)
        for alumno_id, materia_id, anio, cuatrimestre, nota in await cursadas.notas_por_periodo(
            carrera.id, [a.id for a in alumnos]
        ):
            indice, estado = indice_periodo(periodo_cursada(anio, cuatrimestre)), clasificar_nota(nota)
            por_alumno[alumno_id].append((indice, estado))
            if estado in APROBADAS:
                aprobadas[alumno_id].append((indice, materia_id))

        materias = await PlanDeEstudioService(session).materias(list({a.plan_id for a in alumnos}))
        esperadas: dict[Any, list[int]] = {}
        for plan_id, filas in materias.items():
            cursos = [PlanCourse(m.codigo, m.cuatrimestre, m.nucleo) for m in filas]
            serie = expected_series(cursos, ELECTIVE_REQUIREMENTS)
            por_numero = {p.numero: p.materias for p in serie}
            esperadas[plan_id] = [por_numero.get(k, 0) for k in range(1, max(por_numero, default=0) + 1)]

        return [
            {"alu": a.dni, "nombre": f"{a.apellido}, {a.nombre}", "carrera": codigo} | fila
            for a in sorted(alumnos, key=lambda a: (a.apellido, a.nombre))
            # D5: whoever completed the plan stops there; past it there is nothing left to cursar, not a pause.
            for fila in serie_ritmo(
                por_alumno[a.id], egreso(aprobadas[a.id], materias[a.plan_id]) or fin, esperadas[a.plan_id]
            )
        ]
