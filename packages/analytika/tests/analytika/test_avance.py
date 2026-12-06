from types import SimpleNamespace

from analytika.metricas.avance_metrica import avance_por_corte
from analytika.reglas import ELECTIVE_REQUIREMENTS

REQUISITOS = ELECTIVE_REQUIREMENTS[("P", 2015)]


def _materias(nucleo: str | None, area: str | None, n: int, start: int) -> list[SimpleNamespace]:
    return [SimpleNamespace(id=start + i, nucleo=nucleo, area=area) for i in range(n)]


OBLIGATORIAS = _materias("basico", "Programación", 20, 0) + _materias(None, "Inglés", 2, 20)
OPTATIVAS = _materias("complementario", "Programación", 28, 100)
TALLERES = _materias("taller", "Taller", 2, 200)
PLAN = OBLIGATORIAS + OPTATIVAS + TALLERES


def test_egresado_con_tres_optativas_y_un_taller_es_100() -> None:
    aprobadas = {m.id for m in OBLIGATORIAS} | {100, 101, 102, 200}
    assert avance_por_corte(PLAN, aprobadas, REQUISITOS, None) == {"total": (26, 26)}


def test_optativas_de_mas_no_suman() -> None:
    aprobadas = {m.id for m in OPTATIVAS} | {200, 201}
    assert avance_por_corte(PLAN, aprobadas, REQUISITOS, None) == {"total": (4, 26)}


def test_por_nucleo_cada_grupo_electivo_es_un_corte_topeado() -> None:
    aprobadas = {0, 100, 101, 102, 103}
    assert avance_por_corte(PLAN, aprobadas, REQUISITOS, "nucleo") == {
        "basico": (1, 20),
        "sin nucleo": (0, 2),
        "complementario": (3, 3),
        "taller": (0, 1),
    }


def test_por_area_los_electivos_van_en_su_grupo_y_suman_el_total() -> None:
    cortes = avance_por_corte(PLAN, {0, 100}, REQUISITOS, "area")
    assert cortes == {"Programación": (1, 20), "Inglés": (0, 2), "complementario": (1, 3), "taller": (0, 1)}
    assert sum(total for _, total in cortes.values()) == 26


def test_plan_sin_requisitos_cuenta_todas_las_materias() -> None:
    assert avance_por_corte(PLAN, {0, 100}, {}, None) == {"total": (2, 52)}


def test_plan_vacio_igual_da_fila_total() -> None:
    assert avance_por_corte([], set(), {}, None) == {"total": (0, 0)}


def test_grupo_sin_materias_en_el_plan_no_se_exige() -> None:
    # A DB migrated before re-importing planes: every núcleo is null, nothing electivo to require.
    sin_nucleos = [SimpleNamespace(id=m.id, nucleo=None, area=m.area) for m in PLAN]
    assert avance_por_corte(sin_nucleos, {0}, REQUISITOS, None) == {"total": (1, 52)}
