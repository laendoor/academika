from collections import Counter, defaultdict
from typing import Any, NamedTuple

from sqlalchemy.ext.asyncio import AsyncSession

from analytika.abandono import parse_n, periodo_abandono, periodo_completo, plan_completo
from analytika.base import MetricaBase, MetricaResult, Param
from analytika.errors import MetricaNotFoundError, MetricaParamError
from analytika.notas import APROBADAS, clasificar_nota
from analytika.planes import ELECTIVE_REQUIREMENTS
from analytika.services import AlumnoService, CarreraService, CursadaService, PlanDeEstudioService
from analytika.utils.fechas import indice_periodo, periodo_cursada, periodo_de_indice, periodo_lectivo
from analytika.utils.params import param, require_param

RESTAR = "restar"
_COMPLETOS = (RESTAR, "contar")


class Trayectoria(NamedTuple):
    """When an alumno entered the carrera and, if they did, when they left it: by abandono or by completing."""

    entra: int
    abandona: int | None
    completa: int | None


def trayectoria(
    activos: set[int], ingreso: int | None, completa: int | None, referencia: int | None, n: int
) -> Trayectoria | None:
    """An alumno's entry and exit; None with neither an ingreso nor a cursada to place them."""
    entra = ingreso if ingreso is not None else min(activos, default=None)
    if entra is None:
        return None
    # Completo wins over abandono: after the last materia there is no cursada to wait for.
    abandona = None
    if completa is None and referencia is not None:
        abandona = periodo_abandono(activos, ingreso, referencia, n)
    return Trayectoria(entra, abandona, completa)


def evolucion(trayectorias: list[Trayectoria], fin: int, restar_completos: bool) -> list[dict[str, Any]]:
    """Per cuatrimestre: who enters, abandons and completes, and the alumnos left (previous + in − out)."""
    if not trayectorias:
        return []
    entran = Counter(t.entra for t in trayectorias)
    abandonan = Counter(t.abandona for t in trayectorias if t.abandona is not None)
    completan = Counter(t.completa for t in trayectorias if t.completa is not None)
    alumnos = 0
    filas = []
    for i in range(min(entran), fin + 1):
        alumnos += entran[i] - abandonan[i] - (completan[i] if restar_completos else 0)
        filas.append(
            {
                "periodo": periodo_de_indice(i),
                "entran": entran[i],
                "abandonan": abandonan[i],
                "completan": completan[i],
                "alumnos": alumnos,
            }
        )
    return filas


class AlumnosCarreraMetrica(MetricaBase):
    """Evolución de los alumnos de una carrera por cuatrimestre: los que entran, abandonan y completan."""

    key = "alumnos_carrera"
    name = "Alumnos por carrera"
    description = (
        "Por cuatrimestre, cuántos alumnos entran a la carrera, cuántos abandonan (N o más cuatrimestres sin"
        " cursar hasta el último importado, contados desde su última cursada) y cuántos completan el plan."
    )
    params = (
        Param("carrera", required=True, source="carreras"),
        Param("n"),
        Param("completos", "enum", options=_COMPLETOS),
    )

    async def run(self, session: AsyncSession, params: dict[str, Any]) -> MetricaResult:
        codigo = require_param(params, "carrera")
        n = parse_n(params)
        completos = param(params, "completos") or RESTAR
        if completos not in _COMPLETOS:
            raise MetricaParamError(f"completos desconocido: {completos} (usá restar o contar)")
        carrera = await CarreraService(session).find_by_codigo(codigo)
        if carrera is None:
            raise MetricaNotFoundError(f"carrera no encontrada: {codigo}")

        poblacion = await AlumnoService(session).poblacion(carrera.id)
        materias = await PlanDeEstudioService(session).materias(list({a.plan_id for a in poblacion}))
        activos: dict[Any, set[int]] = defaultdict(set)
        aprobadas: dict[Any, dict[int, set[Any]]] = defaultdict(lambda: defaultdict(set))
        cursadas = await CursadaService(session).notas_por_periodo(carrera.id, [a.id for a in poblacion])
        for alumno_id, materia_id, anio, cuatrimestre, nota in cursadas:
            i = indice_periodo(periodo_cursada(anio, cuatrimestre))
            activos[alumno_id].add(i)
            if clasificar_nota(nota) in APROBADAS:
                aprobadas[alumno_id][i].add(materia_id)
        # Per carrera, like Abandono: the last cuatrimestre with cursadas is where inactivity is counted to.
        referencia = max((i for indices in activos.values() for i in indices), default=None)

        trayectorias = []
        for alumno in poblacion:
            ingreso = indice_periodo(periodo_lectivo(alumno.fecha_ingreso)) if alumno.fecha_ingreso else None
            plan = materias[alumno.plan_id]
            completa = periodo_completo(
                aprobadas[alumno.id], lambda hechas, plan=plan: plan_completo(plan, hechas, ELECTIVE_REQUIREMENTS)
            )
            suya = trayectoria(activos[alumno.id], ingreso, completa, referencia, n)
            if suya is not None:
                trayectorias.append(suya)

        fin = max([t.entra for t in trayectorias] + ([referencia] if referencia is not None else []), default=0)
        return {
            "carrera": codigo,
            "n": n,
            "completos": completos,
            "referencia": None if referencia is None else periodo_de_indice(referencia),
            "periodos": evolucion(trayectorias, fin, completos == RESTAR),
        }
