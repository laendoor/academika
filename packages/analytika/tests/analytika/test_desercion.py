from types import SimpleNamespace

from analytika.metricas.desercion_metrica import estado_desercion, inactividad, periodo_de_indice, plan_completo
from analytika.utils.fechas import indice_periodo

REF = indice_periodo("2026-S2")


def _estado(*periodos: str, n: int = 3, ingreso: str | None = None) -> str | None:
    activos = {indice_periodo(p) for p in periodos}
    return estado_desercion(inactividad(activos, REF, ingreso and indice_periodo(ingreso)), n)


def test_n_menos_uno_inactivo_es_riesgo() -> None:
    assert _estado("2025-S2") == "riesgo"


def test_n_inactivo_es_desertor() -> None:
    assert _estado("2025-S1") == "desertor"


def test_actividad_intermedia_reinicia_la_cuenta() -> None:
    assert _estado("2023-S1", "2026-S1") is None


def test_un_cuatrimestre_no_cuenta() -> None:
    assert _estado("2026-S1") is None


def test_activo_en_la_referencia() -> None:
    assert _estado("2026-S2") is None


def test_con_n_2_no_hay_riesgo() -> None:
    assert _estado("2025-S2", n=2) == "desertor"
    assert _estado("2026-S1", n=2) is None


def test_sin_cursadas_cuenta_desde_el_ingreso_inclusive() -> None:
    assert _estado(ingreso="2026-S1") == "riesgo"
    assert _estado(ingreso="2025-S2") == "desertor"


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
