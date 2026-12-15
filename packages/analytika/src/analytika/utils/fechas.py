from datetime import date

from analytika.errors import MetricaParamError


def parse_year(value: str, key: str) -> int:
    if not value.isdigit():
        raise MetricaParamError(f"'{key}' debe ser un número: {value}")
    return int(value)


def periodo_cursada(anio: int, cuatrimestre: str) -> str:
    """Período de una cursada, del año y cuatrimestre de Guaraní ("1C" → S1, "2C" → S2).

    No de `fecha_inscripcion`: uno se inscribe antes de que arranque, y en feb-may caería en el cuatrimestre anterior.
    """
    return f"{anio}-S{cuatrimestre[0]}"


def indice_periodo(periodo: str) -> int:
    """Índice lineal de un período 'YYYY-Sn' para comparar y restar cuatrimestres."""
    anio, semestre = periodo.split("-S")
    return int(anio) * 2 + int(semestre) - 1


# The lectivo S1 runs january to june.
_MES_FIN_S1_LECTIVO = 6
# Ingresos happen in march (S1) and august (S2): every aceptada in the exports has one of the two.
_MES_INGRESO_S1 = 3
_MES_INGRESO_S2 = 8


def periodo_de_indice(indice: int) -> str:
    """Inverso de `indice_periodo`."""
    return f"{indice // 2}-S{indice % 2 + 1}"


def periodo_lectivo(fecha: date) -> str:
    """Cuatrimestre del calendario lectivo de una fecha: ene-jun S1, jul-dic S2, del mismo año.

    Para fechas de trámites (el ingreso), no de exámenes: la mesa de febrero rinde el cuatrimestre anterior.
    """
    return f"{fecha.year}-S{1 if fecha.month <= _MES_FIN_S1_LECTIVO else 2}"


def proximo_ingreso(fecha: date) -> str:
    """First ingreso period after an inscripción date: where a rechazado, who has no ingreso, is counted.

    Ingresos are in march and august, so november 2023 counts for 2024-S1 and may 2024 for 2024-S2.
    """
    if fecha.month < _MES_INGRESO_S1:
        return f"{fecha.year}-S1"
    if fecha.month < _MES_INGRESO_S2:
        return f"{fecha.year}-S2"
    return f"{fecha.year + 1}-S1"
