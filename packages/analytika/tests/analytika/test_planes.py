from analytika.planes import cuatrimestre_cycles


def test_labels_each_cuatrimestre_by_its_cycle_and_order():
    courses = [(1, "introductorio"), (2, "basico"), (3, "basico"), (4, "avanzado")]
    assert cuatrimestre_cycles(courses) == [
        (1, "introductorio", 1),
        (2, "basico", 1),
        (3, "basico", 2),
        (4, "avanzado", 1),
    ]


def test_mixed_cuatrimestre_takes_the_predominant_cycle():
    courses = [(1, "avanzado"), (1, "avanzado"), (1, "basico")]
    assert cuatrimestre_cycles(courses) == [(1, "avanzado", 1)]


def test_tie_goes_to_the_earlier_cycle():
    courses = [(1, "avanzado"), (1, "basico")]
    assert cuatrimestre_cycles(courses) == [(1, "basico", 1)]


def test_electives_close_the_plan_as_c1():
    courses = [(1, "introductorio"), (2, "basico"), (None, "complementario"), (None, "taller"), (None, None)]
    assert cuatrimestre_cycles(courses)[-1] == (3, "complementario", 1)


def test_plan_without_cuatrimestres_has_only_c1():
    assert cuatrimestre_cycles([(None, "basico"), (None, "complementario")]) == [(1, "complementario", 1)]
    assert cuatrimestre_cycles([(None, "basico")]) == []
