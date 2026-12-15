"""Abandono and completo: the rules any metric applies to a carrera's alumnos (#227)."""

from typing import Any

from analytika.errors import MetricaParamError
from analytika.metricas.avance_metrica import avance_por_corte
from analytika.utils.params import param

ABANDONO = "abandono"
RIESGO = "riesgo"
N_DEFAULT = 3
# One inactive cuatrimestre alone is noise (work, travel); risk starts at two, so abandono needs one more.
MIN_INACTIVOS = 2
N_MIN = MIN_INACTIVOS + 1
# Past five cuatrimestres (2.5 years) the risk band swallows almost every slow alumno.
N_MAX = 5


def inactividad(activos: set[int], referencia: int, ingreso: int | None) -> int | None:
    """Cuatrimestres consecutivos sin actividad hasta la referencia, inclusive; None si no hay desde dónde contar.

    Sin cursadas cuenta desde el período de ingreso inclusive (D2 de #52): quien ingresó y nunca cursó abandonó.
    """
    # A reingreso restarts the count: the later of the last cursada and the period before ingreso.
    candidatos = [*activos, *([] if ingreso is None else [ingreso - 1])]
    if not candidatos:
        return None
    ultimo = max(candidatos)
    return max(referencia - ultimo, 0)


def estado_abandono(inactivos: int | None, n: int) -> str | None:
    """`abandono` con N o más cuatrimestres sin actividad, `riesgo` con 2..N-1; uno solo no cuenta."""
    if inactivos is None:
        return None
    if inactivos >= n:
        return ABANDONO
    if inactivos >= MIN_INACTIVOS:
        return RIESGO
    return None


def plan_completo(materias: list[Any], aprobadas: set[Any], requisitos: dict[str, int]) -> bool:
    """Whole plan approved, electives capped as in avance; completo wins over abandono."""
    hechas, total = avance_por_corte(materias, aprobadas & {m.id for m in materias}, requisitos, None)["total"]
    return bool(total) and hechas == total


def parse_n(params: dict[str, Any]) -> int:
    value = param(params, "n")
    if value is None:
        return N_DEFAULT
    if not value.isdigit() or not N_MIN <= int(value) <= N_MAX:
        raise MetricaParamError(f"'n' debe ser un entero entre {N_MIN} y {N_MAX}: {value}")
    return int(value)
