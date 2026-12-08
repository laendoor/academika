from typing import get_args

import pytest
from analytika import Param, list_metrics
from analytika.base import ParamSource

SOURCES = get_args(ParamSource.__value__)


@pytest.mark.parametrize("metrica", list_metrics(), ids=lambda m: m.key)
def test_metrica_registrada_declara_metadata(metrica):
    assert metrica.description.strip()
    assert isinstance(metrica.params, tuple)
    assert all(isinstance(p, Param) for p in metrica.params)
    assert len({p.name for p in metrica.params}) == len(metrica.params)


@pytest.mark.parametrize("metrica", list_metrics(), ids=lambda m: m.key)
def test_params_coherentes(metrica):
    for p in metrica.params:
        assert p.source is None or p.source in SOURCES, p.name
        assert (p.type == "enum") == bool(p.options), p.name
        assert p.max_values is None or p.multiple, p.name


def test_historia_pide_alumno_y_avance_carrera():
    required = {m.key: {p.name for p in m.params if p.required} for m in list_metrics()}
    assert required["historia"] == {"alu"}
    assert required["avance"] == {"carrera"}
