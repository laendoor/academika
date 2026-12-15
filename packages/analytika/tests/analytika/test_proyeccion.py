from analytika.proyeccion import suavizado_exponencial

# TPI 1C ingresantes 2019-2025, the series that made the plain average look bad.
SERIE = [34, 30, 21, 54, 135, 114, 30]


def test_suavizado_exponencial_pesa_mas_lo_reciente() -> None:
    assert suavizado_exponencial(SERIE, 0.5).valor == 65.4
    # alpha = 1 is the naive forecast: the last value.
    assert suavizado_exponencial(SERIE, 1).valor == 30.0


def test_rango_solo_con_3_o_mas_cuatrimestres() -> None:
    assert suavizado_exponencial([], 0.5) is None
    assert suavizado_exponencial([40], 0.5).rango is None
    assert suavizado_exponencial([40, 60], 0.5).rango is None
    bajo, alto = suavizado_exponencial(SERIE, 0.5).rango
    assert bajo <= 65.4 <= alto
