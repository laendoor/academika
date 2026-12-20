from collections import Counter
from typing import Any

from sqlalchemy.ext.asyncio import AsyncSession

from analytika.base import MetricaBase, MetricaResult, Param
from analytika.errors import MetricaNotFoundError
from analytika.proyeccion import Proyeccion, suavizado_exponencial
from analytika.services import CarreraService, InscripcionCarreraService
from analytika.utils.fechas import indice_periodo, periodo_de_indice, periodo_lectivo, proximo_ingreso
from analytika.utils.params import param, require_param

ACEPTADO = "aceptado"
RECHAZADO = "rechazado"
# Weight of the latest cuatrimestre in the smoothing: halfway between the last value and the long average.
ALPHA = 0.5


def periodo_inscripcion(estado: str, fecha_inscripcion: Any, fecha_ingreso: Any) -> str:
    """An aceptada counts in its ingreso; the rest, which have none, in the first ingreso after they applied."""
    if estado == ACEPTADO and fecha_ingreso is not None:
        return periodo_lectivo(fecha_ingreso)
    return proximo_ingreso(fecha_inscripcion)


def _json(p: Proyeccion | None) -> dict[str, Any] | None:
    return p and p._asdict()


class InscripcionesMetrica(MetricaBase):
    """Demanda e ingresantes por cuatrimestre, con la proyección del próximo y drill-down a los ingresantes."""

    key = "inscripciones"
    name = "Inscripciones"
    description = (
        "Por cuatrimestre, las inscripciones a la carrera (ingresantes, rechazados y pendientes) y una proyección"
        " del próximo por suavizado exponencial, con su rango."
    )
    params = (
        Param("carrera", required=True, source="carreras"),
        Param("periodo"),
    )

    async def run(self, session: AsyncSession, params: dict[str, Any]) -> MetricaResult:
        codigo = require_param(params, "carrera")
        periodo = param(params, "periodo")
        carrera = await CarreraService(session).find_by_codigo(codigo)
        if carrera is None:
            raise MetricaNotFoundError(f"carrera no encontrada: {codigo}")
        filas = [
            (periodo_inscripcion(f.estado, f.fecha_inscripcion, f.fecha_ingreso), f)
            for f in await InscripcionCarreraService(session).de_carrera(carrera.id)
        ]
        conteos: dict[str, Counter[str]] = {}
        for suyo, f in filas:
            conteos.setdefault(suyo, Counter())[f.estado] += 1
        result: dict[str, Any] = {"carrera": codigo, "referencia": None, "periodos": [], "proyeccion": None}
        if conteos:
            result |= _serie(conteos)
        if periodo is not None:
            result["alumnos"] = _ingresantes(filas, periodo, codigo)
        return result


def _serie(conteos: dict[str, Counter[str]]) -> dict[str, Any]:
    indices = [indice_periodo(p) for p in conteos]
    # A period with only pendientes is a window still open: the series ends at the last one that was resolved.
    resueltos = [indice_periodo(p) for p, c in conteos.items() if c[ACEPTADO] or c[RECHAZADO]]
    primero, referencia = min(indices), max(resueltos or indices)
    # Contiguous: a cuatrimestre with no inscripción is a zero, not a gap the projection skips.
    periodos = []
    for i in range(primero, referencia + 1):
        c = conteos.get(periodo_de_indice(i), Counter())
        ingresantes, rechazados = c[ACEPTADO], c[RECHAZADO]
        pendientes = c.total() - ingresantes - rechazados
        periodos.append(
            {
                "periodo": periodo_de_indice(i),
                "demanda": c.total(),
                "ingresantes": ingresantes,
                "rechazados": rechazados,
                "pendientes": pendientes,
            }
        )
    proximo = referencia + 1
    # Same type only: 1C with 1C, 2C with 2C, since the 1C takes in far more.
    mismo_tipo = periodos[(proximo - primero) % 2 :: 2]
    return {
        "referencia": periodo_de_indice(referencia),
        "periodos": periodos,
        "proyeccion": {
            "periodo": periodo_de_indice(proximo),
            **{
                campo: _json(suavizado_exponencial([p[campo] for p in mismo_tipo], ALPHA))
                for campo in ("demanda", "ingresantes")
            },
        },
    }


def _ingresantes(filas: list[tuple[str, Any]], periodo: str, codigo: str) -> list[dict[str, Any]]:
    """The aceptados of a period that are alumnos; pre-2016 cohorts have no alumno behind the inscripción."""
    return [
        {
            "alu": f.dni,
            "nombre": f"{f.apellido}, {f.nombre}",
            "carrera": codigo,
            "fecha_inscripcion": f.fecha_inscripcion.isoformat(),
            "fecha_ingreso": f.fecha_ingreso.isoformat() if f.fecha_ingreso else None,
        }
        for suyo, f in sorted(filas, key=lambda x: (x[1].apellido or "", x[1].nombre or ""))
        if suyo == periodo and f.estado == ACEPTADO and f.dni is not None
    ]
