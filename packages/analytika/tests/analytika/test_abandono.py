from types import SimpleNamespace

import pytest
from analytika.abandono import estado_abandono, inactividad, parse_n, periodo_abandono, periodo_completo, plan_completo
from analytika.errors import MetricaParamError
from analytika.utils.fechas import indice_periodo, periodo_de_indice

REF = indice_periodo("2026-S2")


def _estado(*periodos: str, n: int = 3, ingreso: str | None = None) -> str | None:
    activos = {indice_periodo(p) for p in periodos}
    return estado_abandono(inactividad(activos, REF, ingreso and indice_periodo(ingreso)), n)


def test_n_menos_uno_inactivo_es_riesgo() -> None:
    assert _estado("2025-S2") == "riesgo"


def test_n_inactivo_es_abandono() -> None:
    assert _estado("2025-S1") == "abandono"


def test_actividad_intermedia_reinicia_la_cuenta() -> None:
    assert _estado("2023-S1", "2026-S1") is None


def test_un_cuatrimestre_no_cuenta() -> None:
    assert _estado("2026-S1") is None


def test_activo_en_la_referencia() -> None:
    assert _estado("2026-S2") is None


def test_con_n_4_la_franja_de_riesgo_crece() -> None:
    assert _estado("2025-S1", n=4) == "riesgo"
    assert _estado("2024-S2", n=4) == "abandono"


def test_n_acepta_de_3_a_5() -> None:
    assert parse_n({}) == 3
    assert parse_n({"n": "5"}) == 5
    # "²" is a digit to isdigit() but int() rejects it: it must be a 400, not a 500.
    for invalido in ("2", "6", "x", "²"):
        with pytest.raises(MetricaParamError):
            parse_n({"n": invalido})


def test_sin_cursadas_cuenta_desde_el_ingreso_inclusive() -> None:
    assert _estado(ingreso="2026-S1") == "riesgo"
    assert _estado(ingreso="2025-S2") == "abandono"


def test_reingreso_reinicia_la_cuenta_desde_el_ingreso() -> None:
    assert _estado("2020-S1", ingreso="2026-S1") == "riesgo"


def test_sin_cursadas_ni_ingreso_no_se_clasifica() -> None:
    assert _estado() is None


def test_periodo_de_indice_es_la_inversa() -> None:
    assert periodo_de_indice(indice_periodo("2026-S2")) == "2026-S2"
    assert periodo_de_indice(indice_periodo("2023-S1")) == "2023-S1"


PLAN = [SimpleNamespace(id=i, nucleo="basico" if i < 3 else "complementario") for i in range(6)]


def test_plan_completo_con_electivas_topeadas_queda_excluido() -> None:
    assert plan_completo(PLAN, {0, 1, 2, 3}, {"complementario": 1})


def test_plan_incompleto_se_evalua() -> None:
    assert not plan_completo(PLAN, {0, 1, 3, 4, 5}, {"complementario": 1})
    assert not plan_completo([], set(), {})


def _salida(*periodos: str, n: int = 3) -> str | None:
    i = periodo_abandono({indice_periodo(p) for p in periodos}, None, REF, n)
    return None if i is None else periodo_de_indice(i)


def test_abandono_se_fecha_despues_de_la_ultima_cursada_sin_importar_n() -> None:
    assert _salida("2024-S1") == "2024-S2"
    assert _salida("2024-S1", n=5) == "2024-S2"


def test_el_que_se_va_y_vuelve_antes_de_n_no_abandona() -> None:
    # Two cuatrimestres away (2025), back in 2026-S1: the gap never reached N.
    assert _salida("2024-S2", "2026-S1") is None


def test_un_cuatrimestre_sin_cursar_al_final_no_es_abandono() -> None:
    assert _salida("2026-S1") is None


def test_periodo_completo_es_el_de_la_ultima_materia_que_faltaba() -> None:
    aprobadas = {indice_periodo("2024-S1"): {0, 1}, indice_periodo("2025-S1"): {2, 3}, indice_periodo("2025-S2"): {4}}
    i = periodo_completo(aprobadas, lambda hechas: plan_completo(PLAN, hechas, {"complementario": 1}))
    assert periodo_de_indice(i) == "2025-S1"
    assert periodo_completo({indice_periodo("2024-S1"): {0}}, lambda hechas: plan_completo(PLAN, hechas, {})) is None
