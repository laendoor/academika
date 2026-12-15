from collections import defaultdict
from typing import Any

from sqlalchemy.ext.asyncio import AsyncSession

from analytika.abandono import ABANDONO, RIESGO, estado_abandono, inactividad, parse_n, plan_completo
from analytika.base import MetricaBase, MetricaResult, Param
from analytika.errors import MetricaNotFoundError, MetricaParamError
from analytika.notas import APROBADAS, clasificar_nota
from analytika.planes import ELECTIVE_REQUIREMENTS
from analytika.services import AlumnoService, CarreraService, CursadaService, PlanDeEstudioService
from analytika.utils.fechas import indice_periodo, periodo_cursada, periodo_de_indice, periodo_lectivo
from analytika.utils.numeros import porcentaje
from analytika.utils.params import param, require_param

_ESTADOS = (ABANDONO, RIESGO)


class AbandonoMetrica(MetricaBase):
    """Tasa de abandono y en riesgo por cohorte, inferida de la actividad, con drill-down a los alumnos."""

    key = "abandono"
    name = "Abandono"
    description = (
        "Por cohorte (año de ingreso), cuántos alumnos llevan N o más cuatrimestres seguidos sin cursar (abandono)"
        " y cuántos entre 2 y N-1 (en riesgo), hasta el último cuatrimestre importado; excluye el plan completo."
    )
    params = (
        Param("carrera", required=True, source="carreras"),
        Param("n"),
        Param("cohorte"),
        Param("estado", "enum", options=_ESTADOS),
    )

    async def run(self, session: AsyncSession, params: dict[str, Any]) -> MetricaResult:
        codigo = require_param(params, "carrera")
        n = parse_n(params)
        cohorte = param(params, "cohorte")
        estado = param(params, "estado")
        if estado is not None and estado not in _ESTADOS:
            raise MetricaParamError(f"estado desconocido: {estado} (usá abandono o riesgo)")

        carrera = await CarreraService(session).find_by_codigo(codigo)
        if carrera is None:
            raise MetricaNotFoundError(f"carrera no encontrada: {codigo}")
        poblacion = await AlumnoService(session).poblacion(carrera.id)
        materias = await PlanDeEstudioService(session).materias(list({a.plan_id for a in poblacion}))
        cursadas = CursadaService(session)
        aprobadas: dict[Any, set[Any]] = defaultdict(set)
        for alumno_id, materia_id, nota in await cursadas.notas_de_poblacion(carrera.id):
            if clasificar_nota(nota) in APROBADAS:
                aprobadas[alumno_id].add(materia_id)
        activos: dict[Any, set[int]] = defaultdict(set)
        for alumno_id, anio, cuatrimestre in await cursadas.periodos_de_poblacion(carrera.id):
            activos[alumno_id].add(indice_periodo(periodo_cursada(anio, cuatrimestre)))

        # Per carrera, not global (D1 of #52): a carrera imported earlier is not judged by another's newer data.
        referencia = max((i for indices in activos.values() for i in indices), default=None)
        por_cohorte: dict[str, dict[str, int]] = defaultdict(lambda: {"total": 0, ABANDONO: 0, RIESGO: 0})
        filas = []
        for alumno in poblacion:
            plan_materias = materias[alumno.plan_id]
            if plan_completo(plan_materias, aprobadas[alumno.id], ELECTIVE_REQUIREMENTS):
                continue
            anio_ingreso = str(alumno.fecha_ingreso.year) if alumno.fecha_ingreso else "sin ingreso"
            ingreso = indice_periodo(periodo_lectivo(alumno.fecha_ingreso)) if alumno.fecha_ingreso else None
            inactivos = None if referencia is None else inactividad(activos[alumno.id], referencia, ingreso)
            suyo = estado_abandono(inactivos, n)
            cuenta = por_cohorte[anio_ingreso]
            cuenta["total"] += 1
            if suyo is not None:
                cuenta[suyo] += 1
                filas.append((anio_ingreso, suyo, inactivos, alumno))

        result: dict[str, Any] = {
            "carrera": codigo,
            "n": n,
            "referencia": None if referencia is None else periodo_de_indice(referencia),
            "cohortes": [
                {
                    "cohorte": key,
                    "total": c["total"],
                    "abandonos": c[ABANDONO],
                    "riesgo": c[RIESGO],
                    "tasa_abandono": porcentaje(c[ABANDONO], c["total"]),
                    "tasa_riesgo": porcentaje(c[RIESGO], c["total"]),
                }
                for key, c in sorted(por_cohorte.items())
            ],
        }
        if cohorte is not None or estado is not None:
            result["alumnos"] = [
                {
                    "alu": alumno.dni,
                    "nombre": f"{alumno.apellido}, {alumno.nombre}",
                    "carrera": codigo,
                    "cohorte": key,
                    "estado": suyo,
                    "fecha_ingreso": alumno.fecha_ingreso.isoformat() if alumno.fecha_ingreso else None,
                    "cuatrimestre_ingreso": (periodo_lectivo(alumno.fecha_ingreso) if alumno.fecha_ingreso else None),
                    "cuatrimestres_cursados": len(activos[alumno.id]),
                    "inactivos": inactivos,
                    "ultima_actividad": (periodo_de_indice(max(activos[alumno.id])) if activos[alumno.id] else None),
                }
                for key, suyo, inactivos, alumno in sorted(filas, key=lambda f: (-f[2], f[3].apellido, f[3].nombre))
                if (cohorte is None or key == cohorte) and (estado is None or suyo == estado)
            ]
        return result
