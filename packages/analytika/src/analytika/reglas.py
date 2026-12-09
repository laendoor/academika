import logging
from datetime import date

PROMOCIONADO = "promocionado"
APROBADO = "aprobado"
EQUIVALENCIA = "equivalencia"
DESAPROBADO = "desaprobado"
PENDIENTE_APROBACION = "pendiente_aprobacion"
# A materia of the plan with no aprobada cursada: not a grade, so clasificar_nota never returns it.
POR_APROBAR = "por_aprobar"

APROBADAS = frozenset({PROMOCIONADO, APROBADO, EQUIVALENCIA})

# Electives each plan asks for, by núcleo (D11 de #186). Guaraní does not export it: fixed here until #190.
_TPI_LI_ELECTIVES = {"complementario": 3, "taller": 1}
ELECTIVE_REQUIREMENTS: dict[tuple[str, int], dict[str, int]] = {
    ("P", 2015): _TPI_LI_ELECTIVES,
    ("W", 2015): _TPI_LI_ELECTIVES,
    ("W", 2019): _TPI_LI_ELECTIVES,
}

NOTA_MIN_APROBADO = 4
NOTA_MIN_PROMOCIONADO = 6

_CODIGOS_NO_NUMERICOS = {"": PENDIENTE_APROBACION, "A": EQUIVALENCIA, "D": DESAPROBADO, "PA": PENDIENTE_APROBACION}
# Highest threshold first: the first one the grade reaches decides.
_UMBRALES = ((NOTA_MIN_PROMOCIONADO, PROMOCIONADO), (NOTA_MIN_APROBADO, APROBADO))

_MES_INICIO_S1 = 6
_MES_FIN_S1 = 10
_MES_INICIO_S2 = 11

logger = logging.getLogger(__name__)


def clasificar_nota(nota: str | None) -> str:
    """Clasifica una cursada por su nota (D4 de #96).

    Los códigos no numéricos del export (`A`, `D`, `PA`) y la ausencia de nota
    se resuelven acá para que las métricas compartan un solo criterio.
    """
    value = (nota or "").strip().upper()
    if value in _CODIGOS_NO_NUMERICOS:
        return _CODIGOS_NO_NUMERICOS[value]
    if not value.isdigit():
        logger.error("nota desconocida '%s' — se clasifica como pendiente", nota)
        return PENDIENTE_APROBACION

    numero = int(value)
    return next((estado for minimo, estado in _UMBRALES if numero >= minimo), DESAPROBADO)


def periodo_cuatrimestral(fecha: date) -> str:
    """S1 = jun-oct; S2 = nov-may, etiquetado con el año de inicio (D5 de #96).

    Entre 2023 y 2026 el calendario de la UNQ repite la misma estructura: las
    mesas de S1 caen en jul (libres), sep (integradores) y oct (libres e
    integradores); las de S2, en dic, feb y may del año siguiente. Junio y
    noviembre no tienen mesas y pertenecen a la cursada en curso.
    """
    if _MES_INICIO_S1 <= fecha.month <= _MES_FIN_S1:
        return f"{fecha.year}-S1"
    if fecha.month >= _MES_INICIO_S2:
        return f"{fecha.year}-S2"
    return f"{fecha.year - 1}-S2"
