"""Fixed percentage ranges and the count tree a drill-down navigates: group → range → subrange."""

import re
from collections.abc import Callable, Sequence
from typing import Any

from analytika.errors import MetricaParamError
from analytika.utils.params import param

type Range = tuple[int, int]
# (aprobadas, total) of one alumno in one group.
type Count = tuple[int, int]
type Matcher = Callable[[int, int], bool]

# Round, and 50% is half the plan (D2 of #188). Each opens in STEP-point subranges.
# 0-30 split at 15 and 70-100 at 90: as one range each held too many subranges for its alumnos next to the
# others. 15 halves 0-30, so both halves hold about as many counts of materias (4 and 4 of 26).
RANGES: tuple[Range, ...] = ((0, 15), (15, 30), (30, 50), (50, 70), (70, 90), (90, 100))
STEP = 10
_TOP = 100


def label(r: Range) -> str:
    return f"{r[0]}-{r[1]}"


def subranges(r: Range) -> list[Range]:
    # A range that is not a multiple of STEP (0-15) ends in a short one: 0-10, 10-15.
    return [(low, min(low + STEP, r[1])) for low in range(r[0], r[1], STEP)]


def within(value: float, r: Range) -> bool:
    # Half-open, except the top one: 100% belongs to 90-100.
    return r[0] <= value < r[1] or value == r[1] == _TOP


# Materias per subrange: pairs (0-1, 2-3, …) keep a 26-materia plan to a handful of bars per range.
PAIR = 2
# The subrange that opens a whole range's alumnos, without picking a slice of it.
ALL = "all"


def _subs(r: Range, n: int) -> list[tuple[str, Matcher]]:
    """A range's subranges. With a single total (one plan), counts of materias in pairs aligned to even numbers
    ("8-9/26", or "12/26" when the range holds one of the pair): a núcleo of 3 materias can only be at 0, 33, 67 or
    100%, and fixed percent steps would split one value. Mixed totals (n=0): k of n is not comparable, STEP points."""
    if n:
        ks = [k for k in range(n + 1) if within(k / n * 100, r)]
        pairs: dict[int, list[int]] = {}
        for k in ks:
            pairs.setdefault(k // PAIR, []).append(k)
        return [
            (f"{p[0]}/{n}" if len(p) == 1 else f"{p[0]}-{p[-1]}/{n}", lambda h, _t, lo=p[0], hi=p[-1]: lo <= h <= hi)
            for p in pairs.values()
        ]
    return [(label(s), lambda h, t, s=s: within(h / t * 100, s)) for s in subranges(r)]


# A group whose plan has at most this many materias (Taller 1, Inglés 2, Introductorio 3) can only take that many
# values plus one: a bar per value is a frequency table, which is what discrete data with few levels gets.
FEW_MATERIAS = 3


def _values(n: int, vs: list[Count]) -> list[dict[str, Any]]:
    """One range per possible count of materias ("0/2", "1/2", "2/2"), each its own only subrange."""
    counts = {f"{k}/{n}": sum(h == k for h, _ in vs) for k in range(n + 1)}
    return [{"range": name, "count": c, "subranges": [{"range": name, "count": c}]} for name, c in counts.items()]


def count_tree(values: dict[str, list[Count]]) -> list[dict[str, Any]]:
    """How many alumnos fall in each range and subrange, per group; empty ones stay, so a client can show a zero."""
    tree = []
    for group, vs in sorted(values.items()):
        totals = {t for _, t in vs}
        n = next(iter(totals)) if len(totals) == 1 else 0
        ranges = (
            _values(n, vs)
            if 0 < n <= FEW_MATERIAS
            else [
                {
                    "range": label(r),
                    "count": sum(within(h / t * 100, r) for h, t in vs),
                    "subranges": [
                        {"range": name, "count": sum(match(h, t) for h, t in vs)} for name, match in _subs(r, n)
                    ],
                }
                for r in RANGES
            ]
        )
        tree.append({"group": group, "count": len(vs), "ranges": ranges})
    return tree


def _parse(value: str | None, valid: Sequence[Range], name: str) -> Range | None:
    if value is None:
        return None
    match = next((r for r in valid if label(r) == value), None)
    if match is None:
        raise MetricaParamError(f"{name} desconocido: {value} (usá {', '.join(label(r) for r in valid)})")
    return match


# No plan comes near it; _subs walks range(n + 1), so an unbounded n from a request would hang the worker.
MAX_MATERIAS = 200


def _count(value: str) -> tuple[int, int, int] | None:
    """ "8-9/26" → (8, 9, 26); "12/26" → (12, 12, 26); anything else None."""
    m = re.fullmatch(r"(\d+)(?:-(\d+))?/(\d+)", value, re.ASCII)
    if m is None or not 0 < int(m[3]) <= MAX_MATERIAS:
        return None
    return int(m[1]), int(m[2] or m[1]), int(m[3])


def parse_segment(params: dict[str, Any]) -> tuple[Range | None, Matcher | None]:
    """The `range` and `subrange` params, validated: a subrange ("70-80", "8-9/26") only means something in its
    range; a range that is itself a count of materias ("1/2", few-materia groups) opens only to itself or "all"."""
    raw, sub = param(params, "range"), param(params, "subrange")
    if raw is not None and (value := _count(raw)) is not None and value[0] == value[1]:
        if not value[0] <= value[2] <= FEW_MATERIAS:
            raise MetricaParamError(f"range desconocido: {raw} (por valor solo hasta {FEW_MATERIAS} materias)")
        if sub not in (None, ALL, raw):
            raise MetricaParamError(f"subrange desconocido: {sub} (usá {raw} o {ALL})")
        k, _, n = value
        return None, None if sub is None else (lambda h, t: (h, t) == (k, n))
    rng = _parse(raw, RANGES, "range")
    if sub is None:
        return rng, None
    if rng is None:
        raise MetricaParamError("'subrange' pide un 'range'")
    if sub == ALL:
        return rng, lambda h, t: within(h / t * 100, rng)
    if (pair := _count(sub)) is not None:
        # Only the names count_tree publishes: "9-10/26" or "9-8/26" would match nobody, silently.
        n = pair[2]
        match = dict(_subs(rng, n)).get(sub)
        if match is None:
            raise MetricaParamError(f"subrange desconocido: {sub}")
        return rng, lambda h, t: t == n and match(h, t)
    fixed = _parse(sub, subranges(rng), "subrange")
    return rng, lambda h, t: within(h / t * 100, fixed)
