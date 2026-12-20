from datetime import date

import pytest
from analytika.errors import MetricaParamError
from analytika.utils.fechas import indice_periodo, parse_year, periodo_cursada, periodo_lectivo, proximo_ingreso


@pytest.mark.parametrize(("cuatrimestre", "esperado"), [("1C", "2016-S1"), ("2C", "2016-S2")])
def test_periodo_cursada_usa_el_cuatrimestre_de_guarani(cuatrimestre: str, esperado: str) -> None:
    assert periodo_cursada(2016, cuatrimestre) == esperado


def test_indice_periodo():
    assert indice_periodo("2024-S1") == 4048
    assert indice_periodo("2024-S2") - indice_periodo("2023-S2") == 2


def test_parse_year():
    assert parse_year("2018", "ingreso") == 2018


def test_parse_year_invalido():
    with pytest.raises(MetricaParamError, match="ingreso"):
        parse_year("abc", "ingreso")


@pytest.mark.parametrize(
    ("fecha", "periodo"),
    [
        (date(2016, 1, 1), "2016-S1"),
        (date(2016, 3, 16), "2016-S1"),
        (date(2016, 6, 30), "2016-S1"),
        (date(2016, 7, 1), "2016-S2"),
        (date(2016, 12, 31), "2016-S2"),
    ],
)
def test_periodo_lectivo(fecha: date, periodo: str) -> None:
    assert periodo_lectivo(fecha) == periodo


@pytest.mark.parametrize(
    ("fecha", "esperado"),
    [
        (date(2006, 10, 25), "2007-S1"),
        (date(2023, 11, 12), "2024-S1"),
        (date(2024, 1, 20), "2024-S1"),
        (date(2024, 5, 3), "2024-S2"),
        (date(2024, 7, 30), "2024-S2"),
    ],
)
def test_proximo_ingreso_es_el_primer_marzo_o_agosto_posterior(fecha: date, esperado: str) -> None:
    assert proximo_ingreso(fecha) == esperado
