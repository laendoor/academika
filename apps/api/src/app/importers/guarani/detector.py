from collections.abc import Callable
from enum import StrEnum

from app.errors import DetectorError
from app.utils.csv import read_headers
from app.utils.strings import is_integer


class GuaraniSheetType(StrEnum):
    CARRERAS = "carreras"
    MATERIAS = "materias"
    PLANES = "planes_de_estudio"
    CORRELATIVAS = "correlativas"
    ALUMNOS = "alumnos"
    HISTORIAL_CURSADAS = "historial_cursadas"
    INSCRIPCIONES = "inscripciones"
    INSCRIPCIONES_CARRERA = "inscripciones_carrera"


_MATERIAS_COLUMNAS = 5

# Order matters: a sheet can carry columns of several types, and the first rule that matches wins.
_REGLAS: tuple[tuple[Callable[[list[str], set[str]], bool], GuaraniSheetType], ...] = (
    (lambda _, cols: {"fecha_inscripcion", "estado"} <= cols, GuaraniSheetType.INSCRIPCIONES_CARRERA),
    (lambda _, cols: "obligatorias" in cols, GuaraniSheetType.CORRELATIVAS),
    (lambda _, cols: "comisión" in cols, GuaraniSheetType.INSCRIPCIONES),
    (lambda _, cols: "regular" in cols or "result" in cols, GuaraniSheetType.HISTORIAL_CURSADAS),
    (lambda _, cols: "nucleo" in cols or "cuatrimestre" in cols, GuaraniSheetType.PLANES),
    (lambda _, cols: "apellido" in cols and "email" in cols, GuaraniSheetType.ALUMNOS),
    (lambda _, cols: {"codigo", "nombre"} <= cols <= {"codigo", "nombre", "fecha"}, GuaraniSheetType.CARRERAS),
    # ponytail: heurística fallback frágil — cualquier CSV de 5 cols con 2da entera
    # cae acá. Strengthen cuando lleguen planillas reales y aparezca un caso.
    (
        lambda headers, _: len(headers) == _MATERIAS_COLUMNAS and is_integer(headers[1]),
        GuaraniSheetType.MATERIAS,
    ),
)


def detect_type(content: str) -> GuaraniSheetType:
    headers = read_headers(content)
    if not headers:
        raise DetectorError("archivo vacío")
    cols = set(headers)

    tipo = next((tipo for matches, tipo in _REGLAS if matches(headers, cols)), None)
    if tipo is None:
        raise DetectorError(f"no se pudo detectar el tipo de planilla: headers={headers}")
    return tipo
