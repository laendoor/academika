"""Next cuatrimestre's count from the series of the same type (1C with 1C), #227.

Simple exponential smoothing: a level that drifts, weighting the recent more. Why this one and not a
moving average or damped Holt lives in proyecto-finisterre (ADR-011 and its investigation note).
"""

from statistics import stdev
from typing import NamedTuple

# Below this many points a spread of the errors says nothing: project, but without a range.
MIN_RANGO = 3


class Proyeccion(NamedTuple):
    valor: float
    # ± one standard deviation of the method's one-step errors over the series; None with little history.
    rango: tuple[float, float] | None


def _proyeccion(valor: float, errores: list[float], n: int) -> Proyeccion:
    if n >= MIN_RANGO and len(errores) > 1:
        sigma = stdev(errores)
        return Proyeccion(round(valor, 1), (round(max(valor - sigma, 0), 1), round(valor + sigma, 1)))
    return Proyeccion(round(valor, 1), None)


def suavizado_exponencial(serie: list[int], alpha: float) -> Proyeccion | None:
    """Level = alpha · last value + (1 − alpha) · previous level; the forecast is the level."""
    if not serie:
        return None
    nivel = float(serie[0])
    errores = []
    for y in serie[1:]:
        errores.append(y - nivel)
        nivel = alpha * y + (1 - alpha) * nivel
    return _proyeccion(nivel, errores, len(serie))
