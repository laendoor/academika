from types import SimpleNamespace

from analytika.metricas.ritmo_metrica import egreso, serie_ritmo
from analytika.notas import APROBADO, DESAPROBADO, EQUIVALENCIA, PENDIENTE_APROBACION, PROMOCIONADO
from analytika.utils.fechas import indice_periodo as _i


def test_sin_cursadas_no_hay_serie() -> None:
    assert serie_ritmo([], _i("2024-S1"), [4]) == []


def test_tres_cuatrimestres_sin_actividad_cuentan_cero() -> None:
    cursadas = [(_i("2022-S1"), APROBADO), (_i("2024-S1"), PROMOCIONADO)]
    serie = serie_ritmo(cursadas, _i("2024-S1"), [4, 4])
    assert [f["periodo"] for f in serie] == ["2022-S1", "2022-S2", "2023-S1", "2023-S2", "2024-S1"]
    assert [f["aprobadas"] for f in serie] == [1, 0, 0, 0, 1]
    assert [f["acumuladas"] for f in serie] == [1, 1, 1, 1, 2]


def test_la_serie_termina_en_el_ultimo_cuatrimestre_importado() -> None:
    serie = serie_ritmo([(_i("2023-S1"), APROBADO)], _i("2024-S2"), [3])
    assert serie[-1]["periodo"] == "2024-S2"
    assert serie[-1]["n"] == 4


def test_eficiencia_sin_cursadas_no_divide_por_cero() -> None:
    serie = serie_ritmo([(_i("2023-S1"), PENDIENTE_APROBACION)], _i("2023-S2"), [3])
    assert [f["eficiencia"] for f in serie] == [None, None]


def test_eficiencia_es_aprobadas_sobre_cursadas_sin_equivalencias() -> None:
    p = _i("2023-S1")
    serie = serie_ritmo([(p, APROBADO), (p, DESAPROBADO), (p, EQUIVALENCIA)], p, [3])
    assert (serie[0]["aprobadas"], serie[0]["cursadas"], serie[0]["eficiencia"]) == (2, 2, 50.0)
    assert serie[0]["desaprobadas"] == 1


def test_esperadas_acumula_el_plan_y_se_queda_en_su_total() -> None:
    serie = serie_ritmo([(_i("2023-S1"), APROBADO)], _i("2024-S2"), [4, 0, 5])
    assert [f["esperadas"] for f in serie] == [4, 4, 9, 9]


def test_egreso_es_el_cuatrimestre_que_completa_el_plan() -> None:
    plan = [SimpleNamespace(id=i, nucleo="basico", area=None) for i in range(3)]
    aprobadas = [(_i("2023-S1"), 0), (_i("2024-S1"), 2), (_i("2023-S2"), 1)]
    assert egreso(aprobadas, plan) == _i("2024-S1")
    assert egreso(aprobadas[:2], plan) is None


def test_la_serie_corta_en_el_fin_que_recibe() -> None:
    serie = serie_ritmo([(_i("2023-S1"), APROBADO), (_i("2024-S1"), APROBADO)], _i("2023-S2"), [3])
    assert [f["periodo"] for f in serie] == ["2023-S1", "2023-S2"]
