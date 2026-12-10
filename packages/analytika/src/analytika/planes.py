from collections import Counter, defaultdict
from typing import NamedTuple

# Electives each plan asks for, by núcleo (D11 de #186). Guaraní does not export it: fixed here until #190.
_TPI_LI_ELECTIVES = {"complementario": 3, "taller": 1}
ELECTIVE_REQUIREMENTS: dict[tuple[str, int], dict[str, int]] = {
    ("P", 2015): _TPI_LI_ELECTIVES,
    ("W", 2015): _TPI_LI_ELECTIVES,
    ("W", 2019): _TPI_LI_ELECTIVES,
}

# Cycles a cuatrimestre can be labelled with, in curriculum order: ties go to the earlier one.
_CYCLES = ("introductorio", "basico", "avanzado")
ELECTIVE_CYCLE = "complementario"


class PlanCourse(NamedTuple):
    """A course as a plan lists it: its suggested cuatrimestre and núcleo depend on the plan."""

    codigo: str
    cuatrimestre: int | None
    nucleo: str | None


class CuatrimestreCycle(NamedTuple):
    """Cuatrimestre `numero` of a plan is the `orden`-th of its `ciclo`: the 4th of TPI 2015 is A1."""

    numero: int
    ciclo: str
    orden: int

    @property
    def label(self) -> str:
        # ponytail: same rule as PlanCuatrimestre.label's Computed column; read that one once #97 loads from the DB.
        return f"{self.ciclo[0].upper()}{self.orden}"


class SeriesPoint(NamedTuple):
    """Materias the plan expects passed in cuatrimestre `numero`; `label` is None for an extra last bucket."""

    numero: int
    label: str | None
    materias: int


def cuatrimestre_cycles(courses: list[PlanCourse]) -> list[CuatrimestreCycle]:
    """Labels each cuatrimestre of a plan with the cycle most of its courses belong to.

    Numbered within the cycle (A1, A2…); electives, if any, close the plan as one extra cuatrimestre (C1).
    """
    votes: dict[int, Counter[str]] = defaultdict(Counter)
    for course in courses:
        if course.cuatrimestre is not None and course.nucleo in _CYCLES:
            votes[course.cuatrimestre][course.nucleo] += 1
    result: list[CuatrimestreCycle] = []
    orden: Counter[str] = Counter()
    for numero in sorted(votes):
        ciclo = max(_CYCLES, key=lambda c: (votes[numero][c], -_CYCLES.index(c)))
        orden[ciclo] += 1
        result.append(CuatrimestreCycle(numero, ciclo, orden[ciclo]))
    if any(course.nucleo == ELECTIVE_CYCLE for course in courses):
        result.append(CuatrimestreCycle(max(votes, default=0) + 1, ELECTIVE_CYCLE, 1))
    return result


# Where the series places what the export leaves without cuatrimestre: a label (B2) or a numero (6).
# Lean's criterion, written nowhere (D1 and D4 of #208): the taller goes once the student knows the
# faculty, Inglés I alongside the first básico cuatrimestre, Inglés II halfway through.
TALLER_PLACEMENT: str | int = "B2"
COURSE_PLACEMENT: dict[str, str | int] = {"90000": "B1", "90028": 6}


def expected_series(courses: list[PlanCourse], requirements: dict[str, int]) -> list[SeriesPoint]:
    """How many materias the plan expects passed in each cuatrimestre.

    Electives count as many as the plan asks for (`requirements`), not as many as it offers. An
    obligatoria with neither cuatrimestre nor placement goes to the last cuatrimestre.
    """
    cycles = cuatrimestre_cycles(courses)
    labels = {cycle.numero: cycle.label for cycle in cycles}
    by_label = {label: numero for numero, label in labels.items()}
    last = max(labels, default=0)
    if ELECTIVE_CYCLE not in {cycle.ciclo for cycle in cycles}:
        last += 1
    counts: Counter[int] = Counter()

    def place(where: str | int) -> int:
        numero = by_label.get(where) if isinstance(where, str) else where
        return numero if numero in labels else last

    for course in courses:
        if course.nucleo in requirements:
            continue
        if course.cuatrimestre is not None:
            counts[course.cuatrimestre] += 1
        else:
            counts[place(COURSE_PLACEMENT.get(course.codigo, last))] += 1
    counts[place(TALLER_PLACEMENT)] += requirements.get("taller", 0)
    counts[last] += requirements.get(ELECTIVE_CYCLE, 0)
    return [SeriesPoint(numero, labels.get(numero), counts[numero]) for numero in sorted(counts) if counts[numero]]
