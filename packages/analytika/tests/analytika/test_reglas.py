import logging

import pytest
from analytika.reglas import (
    APROBADO,
    DESAPROBADO,
    EQUIVALENCIA,
    PENDIENTE_APROBACION,
    PROMOCIONADO,
    clasificar_nota,
)


@pytest.mark.parametrize(
    ("nota", "clase"),
    [
        ("10", PROMOCIONADO),
        ("6", PROMOCIONADO),
        ("5", APROBADO),
        ("4", APROBADO),
        ("3", DESAPROBADO),
        ("1", DESAPROBADO),
        ("A", EQUIVALENCIA),
        ("a", EQUIVALENCIA),
        ("D", DESAPROBADO),
        ("PA", PENDIENTE_APROBACION),
        (" 7 ", PROMOCIONADO),
        (None, PENDIENTE_APROBACION),
        ("", PENDIENTE_APROBACION),
    ],
)
def test_clasificar_nota(nota: str | None, clase: str) -> None:
    assert clasificar_nota(nota) == clase


def test_nota_desconocida_loguea_y_queda_pendiente(caplog) -> None:
    with caplog.at_level(logging.ERROR):
        assert clasificar_nota("X") == PENDIENTE_APROBACION

    assert "nota desconocida 'X'" in caplog.text
