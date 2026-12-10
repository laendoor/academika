from collections import Counter, defaultdict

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


def cuatrimestre_cycles(courses: list[tuple[int | None, str | None]]) -> list[tuple[int, str, int]]:
    """(cuatrimestre, núcleo) of a plan's courses → (numero, ciclo, orden) per cuatrimestre.

    Each cuatrimestre takes its predominant cycle and is numbered within it (A1, A2…); electives,
    if any, close the plan as one extra cuatrimestre (C1).
    """
    votes: dict[int, Counter[str]] = defaultdict(Counter)
    for cuatrimestre, nucleo in courses:
        if cuatrimestre is not None and nucleo in _CYCLES:
            votes[cuatrimestre][nucleo] += 1
    result: list[tuple[int, str, int]] = []
    orden: Counter[str] = Counter()
    for numero in sorted(votes):
        ciclo = max(_CYCLES, key=lambda c: (votes[numero][c], -_CYCLES.index(c)))
        orden[ciclo] += 1
        result.append((numero, ciclo, orden[ciclo]))
    if any(nucleo == ELECTIVE_CYCLE for _, nucleo in courses):
        result.append((max(votes, default=0) + 1, ELECTIVE_CYCLE, 1))
    return result
