from analytika.planes import CuatrimestreCycle, PlanCourse, SeriesPoint, cuatrimestre_cycles, expected_series


def _course(cuatrimestre: int | None, nucleo: str | None, codigo: str = "0") -> PlanCourse:
    return PlanCourse(codigo, cuatrimestre, nucleo)


def _plan(series: list[tuple[str, int]]) -> list[PlanCourse]:
    """Courses for a series given as (núcleo, materias) per cuatrimestre, codes made up."""
    return [_course(n, nucleo, f"{n}-{k}") for n, (nucleo, count) in enumerate(series, 1) for k in range(count)]


def test_labels_each_cuatrimestre_by_its_cycle_and_order():
    courses = [_course(1, "introductorio"), _course(2, "basico"), _course(3, "basico"), _course(4, "avanzado")]
    cycles = cuatrimestre_cycles(courses)
    assert cycles == [
        CuatrimestreCycle(1, "introductorio", 1),
        CuatrimestreCycle(2, "basico", 1),
        CuatrimestreCycle(3, "basico", 2),
        CuatrimestreCycle(4, "avanzado", 1),
    ]
    assert [c.label for c in cycles] == ["I1", "B1", "B2", "A1"]


def test_mixed_cuatrimestre_takes_the_predominant_cycle():
    courses = [_course(1, "avanzado"), _course(1, "avanzado"), _course(1, "basico")]
    assert cuatrimestre_cycles(courses) == [CuatrimestreCycle(1, "avanzado", 1)]


def test_tie_goes_to_the_earlier_cycle():
    assert cuatrimestre_cycles([_course(1, "avanzado"), _course(1, "basico")]) == [CuatrimestreCycle(1, "basico", 1)]


def test_electives_close_the_plan_as_c1():
    courses = [_course(1, "introductorio"), _course(2, "basico"), _course(None, "complementario"), _course(None, None)]
    assert cuatrimestre_cycles(courses)[-1].label == "C1"
    assert cuatrimestre_cycles(courses)[-1].numero == 3


def test_plan_without_cuatrimestres_has_only_c1():
    assert cuatrimestre_cycles([_course(None, "basico"), _course(None, "complementario")]) == [
        CuatrimestreCycle(1, "complementario", 1)
    ]
    assert cuatrimestre_cycles([_course(None, "basico")]) == []


TPI_2015 = _plan(
    [("introductorio", 3), ("basico", 3), ("basico", 3), ("avanzado", 4), ("avanzado", 4), ("avanzado", 3)]
)
ELECTIVES = [
    _course(None, "complementario", "1305"),
    _course(None, "complementario", "1306"),
    _course(None, "taller", "751"),
]
INGLES = [_course(None, None, "90000"), _course(None, None, "90028")]
REQUIREMENTS = {"complementario": 3, "taller": 1}


def _labels(series: list[SeriesPoint]) -> list[tuple[str | None, int]]:
    return [(point.label, point.materias) for point in series]


def test_tpi_2015_series_places_taller_ingles_and_optativas():
    assert _labels(expected_series(TPI_2015 + ELECTIVES + INGLES, REQUIREMENTS)) == [
        ("I1", 3), ("B1", 4), ("B2", 4), ("A1", 4), ("A2", 4), ("A3", 4), ("C1", 3),
    ]  # fmt: skip


def test_obligatoria_without_cuatrimestre_or_placement_goes_last():
    series = expected_series(TPI_2015 + ELECTIVES + [_course(None, None, "9999")], REQUIREMENTS)
    assert series[-1] == SeriesPoint(7, "C1", 4)


def test_plan_without_cuatrimestres_puts_everything_in_one_bucket():
    courses = [_course(None, "basico", "487"), _course(None, "basico", "1033"), _course(None, "complementario", "1305")]
    assert expected_series(courses, REQUIREMENTS) == [SeriesPoint(1, "C1", 6)]


def test_plan_without_electives_gets_an_unlabelled_last_bucket():
    courses = [_course(1, "basico", "487"), _course(None, None, "9999")]
    assert expected_series(courses, {}) == [SeriesPoint(1, "B1", 1), SeriesPoint(2, None, 1)]


LI = _plan(
    [("introductorio", 3), ("basico", 3), ("basico", 3), ("basico", 5), ("basico", 4), ("basico", 4)]
    + [("basico", 4), ("basico", 4), ("avanzado", 3), ("avanzado", 3), ("avanzado", 2)]
)
LI_ELECTIVES = [_course(None, "complementario", "1305"), _course(None, "taller", "751"), _course(None, "taller", "752")]


def test_li_series_counts_one_taller_out_of_two():
    assert _labels(expected_series(LI + LI_ELECTIVES + INGLES, REQUIREMENTS)) == [
        ("I1", 3), ("B1", 4), ("B2", 4), ("B3", 5), ("B4", 4), ("B5", 5),
        ("B6", 4), ("B7", 4), ("A1", 3), ("A2", 3), ("A3", 2), ("C1", 3),
    ]  # fmt: skip
