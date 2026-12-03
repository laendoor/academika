import pytest
from analytika.errors import MetricaParamError
from analytika.utils.params import param_list


def test_param_list_separa_por_coma_sin_repetir():
    assert param_list({"alu": " 1, 2,1 ,"}, "alu") == ["1", "2"]
    assert param_list({}, "alu") == []


def test_param_list_respeta_el_maximo():
    assert param_list({"alu": "1,2"}, "alu", 2) == ["1", "2"]
    with pytest.raises(MetricaParamError, match="hasta 2"):
        param_list({"alu": "1,2,3"}, "alu", 2)
