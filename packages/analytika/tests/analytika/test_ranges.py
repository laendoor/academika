import pytest
from analytika.errors import MetricaParamError
from analytika.utils.ranges import count_tree, parse_segment


def test_cuenta_por_rango_y_subrango_con_bordes_semiabiertos() -> None:
    [total] = count_tree({"total": [0.0, 29.9, 30.0, 69.9, 100.0]})
    assert total["count"] == 5
    assert [(r["range"], r["count"]) for r in total["ranges"]] == [
        ("0-30", 2),
        ("30-50", 1),
        ("50-70", 1),
        ("70-100", 1),
    ]
    assert [(s["range"], s["count"]) for s in total["ranges"][3]["subranges"]] == [
        ("70-80", 0),
        ("80-90", 0),
        ("90-100", 1),
    ]


def test_un_grupo_por_valor_y_los_rangos_vacios_quedan_en_cero() -> None:
    groups = count_tree({"taller": [100.0], "basico": [10.0]})
    assert [g["group"] for g in groups] == ["basico", "taller"]
    assert sum(r["count"] for r in groups[0]["ranges"]) == 1
    assert [len(r["subranges"]) for r in groups[0]["ranges"]] == [3, 2, 2, 3]


def test_el_subrango_va_dentro_de_su_rango() -> None:
    assert parse_segment({"range": "0-30", "subrange": "10-20"}) == ((0, 30), (10, 20))
    with pytest.raises(MetricaParamError, match="subrange"):
        parse_segment({"range": "0-30", "subrange": "50-60"})
    with pytest.raises(MetricaParamError, match="pide un 'range'"):
        parse_segment({"subrange": "50-60"})
