import logging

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
