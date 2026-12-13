"""The synthetic set generator (#186): meets the ticket's criteria and is deterministic per seed."""

from pathlib import Path

import gen_synthetic_data as gen


def test_canonical_seed_meets_the_acceptance_criteria() -> None:
    pairs = gen.generate(1.0, 186)
    assert gen.check(pairs, 1.0, gen.inscripciones_carrera(pairs, 1.0, 186)) == []


def test_same_seed_same_csvs_byte_for_byte(tmp_path: Path) -> None:
    for d in ("a", "b"):
        pairs = gen.generate(0.2, 7)
        gen.write(pairs, gen.inscripciones_carrera(pairs, 0.2, 7), tmp_path / d, "ts")

    def contents(directory: Path) -> dict[str, bytes]:
        return {f.name: f.read_bytes() for f in directory.glob("*.csv")}

    assert contents(tmp_path / "a") == contents(tmp_path / "b")
