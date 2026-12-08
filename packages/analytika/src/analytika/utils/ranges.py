"""Fixed percentage ranges and the count tree a drill-down navigates: group → range → subrange."""

from collections.abc import Sequence
from typing import Any

from analytika.errors import MetricaParamError
from analytika.utils.params import param

type Range = tuple[int, int]

# Round, and 50% is half the plan (D2 of #188). Each opens in STEP-point subranges.
RANGES: tuple[Range, ...] = ((0, 30), (30, 50), (50, 70), (70, 100))
STEP = 10
_TOP = 100


def label(r: Range) -> str:
    return f"{r[0]}-{r[1]}"


def subranges(r: Range) -> list[Range]:
    return [(low, low + STEP) for low in range(r[0], r[1], STEP)]


def within(value: float, r: Range) -> bool:
    # Half-open, except the top one: 100% belongs to 70-100 and to 90-100.
    return r[0] <= value < r[1] or value == r[1] == _TOP


def count_tree(values: dict[str, list[float]]) -> list[dict[str, Any]]:
    """How many values fall in each range and subrange, per group; empty ones stay, so a client can show a zero."""
    return [
        {
            "group": group,
            "count": len(vs),
            "ranges": [
                {
                    "range": label(r),
                    "count": sum(within(v, r) for v in vs),
                    "subranges": [{"range": label(s), "count": sum(within(v, s) for v in vs)} for s in subranges(r)],
                }
                for r in RANGES
            ],
        }
        for group, vs in sorted(values.items())
    ]


def _parse(value: str | None, valid: Sequence[Range], name: str) -> Range | None:
    if value is None:
        return None
    match = next((r for r in valid if label(r) == value), None)
    if match is None:
        raise MetricaParamError(f"{name} desconocido: {value} (usá {', '.join(label(r) for r in valid)})")
    return match


def parse_segment(params: dict[str, Any]) -> tuple[Range | None, Range | None]:
    """The `range` and `subrange` params, validated: a subrange only means something inside its range."""
    rng = _parse(param(params, "range"), RANGES, "range")
    if rng is None and param(params, "subrange") is not None:
        raise MetricaParamError("'subrange' pide un 'range'")
    return rng, _parse(param(params, "subrange"), subranges(rng) if rng else [], "subrange")
