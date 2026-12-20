from analytika.metricas.alumnos_carrera_metrica import Trayectoria, evolucion, trayectoria
from analytika.utils.fechas import indice_periodo

S1, S2, S3 = (indice_periodo(p) for p in ("2024-S1", "2024-S2", "2025-S1"))


def test_alumnos_son_los_anteriores_mas_los_que_entran_menos_los_que_salen() -> None:
    trayectorias = [
        Trayectoria(S1, None, None),
        Trayectoria(S1, S2, None),  # abandons
        Trayectoria(S1, None, S3),  # completes
        Trayectoria(S2, None, None),
    ]
    filas = evolucion(trayectorias, S3, restar_completos=True)
    assert [(f["periodo"], f["entran"], f["abandonan"], f["completan"], f["alumnos"]) for f in filas] == [
        ("2024-S1", 3, 0, 0, 3),
        ("2024-S2", 1, 1, 0, 3),
        ("2025-S1", 0, 0, 1, 2),
    ]


def test_sin_restar_completos_siguen_contando() -> None:
    filas = evolucion([Trayectoria(S1, None, S2)], S2, restar_completos=False)
    assert [(f["completan"], f["alumnos"]) for f in filas] == [(0, 1), (1, 1)]


def test_sin_alumnos_no_hay_serie() -> None:
    assert evolucion([], S1, restar_completos=True) == []


REF = indice_periodo("2026-S2")


def test_completo_con_3_cuatrimestres_sin_cursar_es_completo_no_abandono() -> None:
    ultima = indice_periodo("2025-S1")
    t = trayectoria({S1, ultima}, S1, ultima, REF, 3)
    assert t == Trayectoria(S1, None, ultima)


def test_incompleto_con_3_cuatrimestres_sin_cursar_abandona() -> None:
    t = trayectoria({S1, indice_periodo("2025-S1")}, S1, None, REF, 3)
    assert t == Trayectoria(S1, indice_periodo("2025-S2"), None)


def test_sin_ingreso_entra_con_su_primera_cursada_y_sin_nada_no_cuenta() -> None:
    assert trayectoria({S2, S3}, None, None, S3, 3).entra == S2
    assert trayectoria(set(), None, None, REF, 3) is None
