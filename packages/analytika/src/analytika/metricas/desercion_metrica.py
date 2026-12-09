from collections import defaultdict
from typing import Any

from sqlalchemy.ext.asyncio import AsyncSession

from analytika.base import MetricaBase, MetricaResult, Param
from analytika.errors import MetricaNotFoundError, MetricaParamError
from analytika.metricas.avance_metrica import avance_por_corte
from analytika.reglas import APROBADAS, ELECTIVE_REQUIREMENTS, clasificar_nota, periodo_cuatrimestral
from analytika.services import AlumnoService, CarreraService, CursadaService, PlanDeEstudioService
from analytika.utils.fechas import indice_periodo, periodo
from analytika.utils.numeros import porcentaje
from analytika.utils.params import param, require_param

N_DEFAULT = 3
# One inactive cuatrimestre alone is noise (work, travel); risk starts at two.
MIN_INACTIVOS = 2
# Past five cuatrimestres (2.5 years) the risk band swallows almost every slow alumno.
N_MAX = 5
_ESTADOS = ("desertor", "riesgo")


def periodo_de_indice(indice: int) -> str:
    return f"{indice // 2}-S{indice % 2 + 1}"


def inactividad(activos: set[int], referencia: int, ingreso: int | None) -> int | None:
    """Cuatrimestres consecutivos sin actividad hasta la referencia, inclusive; None si no hay desde dónde contar.

    Sin cursadas cuenta desde el período de ingreso inclusive (D2 de #52): quien ingresó y nunca cursó desertó.
    """
    # A reingreso restarts the count: the later of the last cursada and the period before ingreso.
    candidatos = [*activos, *([] if ingreso is None else [ingreso - 1])]
    if not candidatos:
        return None
    ultimo = max(candidatos)
    return max(referencia - ultimo, 0)


def estado_desercion(inactivos: int | None, n: int) -> str | None:
    """`desertor` con N o más cuatrimestres sin actividad, `riesgo` con 2..N-1; uno solo no cuenta."""
    if inactivos is None:
        return None
    if inactivos >= n:
        return "desertor"
    if inactivos >= MIN_INACTIVOS:
        return "riesgo"
    return None


def plan_completo(materias: list[Any], aprobadas: set[Any], requisitos: dict[str, int]) -> bool:
    """Whole plan approved, electives capped as in avance: a graduate is not a dropout."""
    hechas, total = avance_por_corte(materias, aprobadas & {m.id for m in materias}, requisitos, None)["total"]
    return bool(total) and hechas == total


def _parse_n(params: dict[str, Any]) -> int:
    value = param(params, "n")
    if value is None:
        return N_DEFAULT
    if not value.isdigit() or not MIN_INACTIVOS <= int(value) <= N_MAX:
        raise MetricaParamError(f"'n' debe ser un entero entre {MIN_INACTIVOS} y {N_MAX}: {value}")
    return int(value)


class DesercionMetrica(MetricaBase):
    """Tasa de desertores y en riesgo por cohorte, inferida de la actividad, con drill-down a los alumnos."""

    key = "desercion"
    name = "Deserción"
    description = (
        "Por cohorte (año de ingreso), cuántos alumnos llevan N o más cuatrimestres seguidos sin cursar (desertores)"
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
        n = _parse_n(params)
        cohorte = param(params, "cohorte")
        estado = param(params, "estado")
        if estado is not None and estado not in _ESTADOS:
            raise MetricaParamError(f"estado desconocido: {estado} (usá desertor o riesgo)")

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
        for alumno_id, anio, cuatrimestre, fecha in await cursadas.periodos_de_poblacion(carrera.id):
            activos[alumno_id].add(indice_periodo(periodo(anio, cuatrimestre, fecha)))

        # Per carrera, not global (D1 of #52): a carrera imported earlier is not judged by another's newer data.
        referencia = max((i for indices in activos.values() for i in indices), default=None)
        por_cohorte: dict[str, dict[str, int]] = defaultdict(lambda: {"total": 0, "desertor": 0, "riesgo": 0})
        filas = []
        for alumno in poblacion:
            plan_materias = materias[alumno.plan_id]
            requisitos = ELECTIVE_REQUIREMENTS.get((codigo, alumno.plan_anio), {})
            if plan_completo(plan_materias, aprobadas[alumno.id], requisitos):
                continue
            anio_ingreso = str(alumno.fecha_ingreso.year) if alumno.fecha_ingreso else "sin ingreso"
            # Cohorte is the calendar year; ingreso the cuatrimestre, like cursadas (March 2024 is 2023-S2).
            ingreso = indice_periodo(periodo_cuatrimestral(alumno.fecha_ingreso)) if alumno.fecha_ingreso else None
            inactivos = None if referencia is None else inactividad(activos[alumno.id], referencia, ingreso)
            suyo = estado_desercion(inactivos, n)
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
                    "desertores": c["desertor"],
                    "riesgo": c["riesgo"],
                    "tasa_desercion": porcentaje(c["desertor"], c["total"]),
                    "tasa_riesgo": porcentaje(c["riesgo"], c["total"]),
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
                    "cuatrimestre_ingreso": (
                        periodo_cuatrimestral(alumno.fecha_ingreso) if alumno.fecha_ingreso else None
                    ),
                    "cuatrimestres_cursados": len(activos[alumno.id]),
                    "inactivos": inactivos,
                    "ultima_actividad": (periodo_de_indice(max(activos[alumno.id])) if activos[alumno.id] else None),
                }
                for key, suyo, inactivos, alumno in sorted(filas, key=lambda f: (-f[2], f[3].apellido, f[3].nombre))
                if (cohorte is None or key == cohorte) and (estado is None or suyo == estado)
            ]
        return result
