import pytest
from analytika.errors import MetricaParamError
from analytika.utils.ranges import count_tree, parse_segment


def test_cuenta_por_rango_y_subrango_con_bordes_semiabiertos() -> None:
    # Two totals (two plans): k of n is not comparable, so 10-point subranges.
    [total] = count_tree({"total": [(0, 10), (299, 1000), (3, 10), (699, 1000), (10, 10)]})
    assert total["count"] == 5
    assert [(r["range"], r["count"]) for r in total["ranges"]] == [
        ("0-15", 1),
        ("15-30", 1),
        ("30-50", 1),
        ("50-70", 1),
        ("70-90", 0),
        ("90-100", 1),
    ]
    assert [(s["range"], s["count"]) for s in total["ranges"][4]["subranges"]] == [("70-80", 0), ("80-90", 0)]
    # The top range is one step: 100% lands in it.
    assert [(s["range"], s["count"]) for s in total["ranges"][5]["subranges"]] == [("90-100", 1)]


def test_con_un_solo_total_el_subrango_es_cada_cantidad_de_materias() -> None:
    # Básico of TPI has 7 materias: 50-70% can only be 4 of 7, never an empty 50-60 beside a full one.
    [basico] = count_tree({"basico": [(4, 7), (4, 7), (0, 7), (7, 7)]})
    by_range = {r["range"]: r["subranges"] for r in basico["ranges"]}
    assert by_range["50-70"] == [{"range": "4/7", "count": 2}]
    # A pair split by the range edge keeps only its half inside: 3/7 here, its 2 lives in 15-30.
    assert by_range["30-50"] == [{"range": "3/7", "count": 0}]
    assert by_range["70-90"] == [{"range": "5/7", "count": 0}, {"range": "6/7", "count": 0}]
    assert by_range["90-100"] == [{"range": "7/7", "count": 1}]


def test_un_grupo_por_valor_y_los_rangos_vacios_quedan_en_cero() -> None:
    groups = count_tree({"taller": [(1, 1)], "basico": [(1, 10)]})
    assert [g["group"] for g in groups] == ["basico", "taller"]
    assert sum(r["count"] for r in groups[0]["ranges"]) == 1
    assert [len(r["subranges"]) for r in groups[0]["ranges"]] == [1, 1, 2, 2, 2, 2]


def test_el_subrango_va_dentro_de_su_rango() -> None:
    # 0-15 is not a multiple of 10: its last subrange is the short 10-15.
    rng, fixed = parse_segment({"range": "0-15", "subrange": "10-15"})
    assert rng == (0, 15)
    assert fixed is not None and fixed(1, 10) and not fixed(2, 10)
    _, count = parse_segment({"range": "50-70", "subrange": "4/7"})
    assert count is not None and count(4, 7) and not count(4, 8)
    with pytest.raises(MetricaParamError, match="subrange"):
        parse_segment({"range": "0-15", "subrange": "50-60"})
    with pytest.raises(MetricaParamError, match="subrange"):
        parse_segment({"range": "0-15", "subrange": "4/7"})
    with pytest.raises(MetricaParamError, match="pide un 'range'"):
        parse_segment({"subrange": "50-60"})


def test_con_muchas_materias_los_subrangos_van_de_a_dos() -> None:
    # 26 materias, 30-50%: 8..12 aprobadas, in pairs aligned to even counts.
    [total] = count_tree({"total": [(8, 26), (9, 26), (11, 26), (12, 26)]})
    subs = {r["range"]: r["subranges"] for r in total["ranges"]}["30-50"]
    assert subs == [
        {"range": "8-9/26", "count": 2},
        {"range": "10-11/26", "count": 1},
        {"range": "12/26", "count": 1},
    ]
    _, pair = parse_segment({"range": "30-50", "subrange": "8-9/26"})
    assert pair is not None and pair(9, 26) and not pair(10, 26)


def test_all_abre_el_rango_entero() -> None:
    _, todos = parse_segment({"range": "30-50", "subrange": "all"})
    assert todos is not None and todos(8, 26) and not todos(14, 26)


def test_grupos_de_pocas_materias_van_por_valor() -> None:
    # Taller has 1 materia, Inglés 2: < 100% / 100%, and 0 / 50 / 100%, not percent ranges they cannot fill.
    taller, ingles = count_tree({"taller": [(0, 1), (1, 1), (1, 1)], "ingles": [(0, 2), (1, 2), (2, 2)]})[::-1]
    assert [(r["range"], r["count"]) for r in taller["ranges"]] == [("0/1", 1), ("1/1", 2)]
    assert [r["range"] for r in ingles["ranges"]] == ["0/2", "1/2", "2/2"]
    assert taller["ranges"][1]["subranges"] == [{"range": "1/1", "count": 2}]
    _, todos = parse_segment({"range": "1/2", "subrange": "all"})
    assert todos is not None and todos(1, 2) and not todos(2, 2)
    with pytest.raises(MetricaParamError, match="subrange"):
        parse_segment({"range": "1/2", "subrange": "0/2"})


@pytest.mark.parametrize(
    "params",
    [
        {"range": "99/2", "subrange": "all"},
        {"range": "5/26"},
        {"range": "0-30"},
        {"range": "30-50", "subrange": "9-10/26"},
        {"range": "30-50", "subrange": "9-8/26"},
        {"range": "30-50", "subrange": "6-7/26"},
        {"range": "30-50", "subrange": "3/0"},
        {"range": "30-50", "subrange": "a/2"},
        {"range": "0-15", "subrange": "²/26"},
        {"range": "²/3"},
        {"range": "0-15", "subrange": "0-1/30000000"},
    ],
)
def test_rechaza_segmentos_que_el_arbol_no_publica(params: dict[str, str]) -> None:
    with pytest.raises(MetricaParamError):
        parse_segment(params)


def test_el_par_es_de_su_plan_y_el_valor_sin_subrango_no_filtra() -> None:
    _, pair = parse_segment({"range": "30-50", "subrange": "8-9/26"})
    assert pair is not None and not pair(9, 40)
    assert parse_segment({"range": "1/2"}) == (None, None)
    _, same = parse_segment({"range": "1/2", "subrange": "1/2"})
    assert same is not None and same(1, 2) and not same(1, 3)
