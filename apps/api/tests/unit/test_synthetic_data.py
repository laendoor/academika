"""The synthetic set generator (#186): meets the ticket's criteria and is deterministic per seed."""

import importlib.util
from pathlib import Path

REPO = Path(__file__).parents[4]
_spec = importlib.util.spec_from_file_location("gen_synthetic_data", REPO / "tools" / "gen_synthetic_data.py")
gen = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(gen)


def test_canonical_seed_meets_the_acceptance_criteria() -> None:
    assert gen.check(gen.generate(1.0, 186), 1.0) == []


def test_same_seed_same_csvs_byte_for_byte(tmp_path: Path) -> None:
    gen.write(gen.generate(0.2, 7), tmp_path / "a", "ts")
    gen.write(gen.generate(0.2, 7), tmp_path / "b", "ts")

    def contents(directory: Path) -> dict[str, bytes]:
        return {f.name: f.read_bytes() for f in directory.glob("*.csv")}

    assert contents(tmp_path / "a") == contents(tmp_path / "b")
