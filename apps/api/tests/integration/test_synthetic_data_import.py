"""A generated synthetic set (#186) imports without skips and reads right in the avance metric."""

import importlib.util
from pathlib import Path

from analytika import find_metric
from sqlalchemy.ext.asyncio import AsyncSession

from app.importers.guarani.detector import detect_type
from app.services.guarani_importer import GuaraniImporterService
from app.services.guarani_upload_service import GuaraniUploadService

REPO = Path(__file__).parents[4]
_spec = importlib.util.spec_from_file_location("gen_synthetic_data", REPO / "tools" / "gen_synthetic_data.py")
gen = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(gen)


async def test_imports_without_skips_and_a_tpi_graduate_is_at_100(db_session: AsyncSession, tmp_path: Path) -> None:
    pairs = gen.generate(1.0, 186)
    gen.write(pairs, tmp_path, "ts")
    files = [(f.name, f.read_bytes()) for f in tmp_path.glob("*.csv")]
    # The same order the upload uses: carreras and materias before what references them.
    ordered = GuaraniUploadService(session_factory=None)._sort_by_dependency(files)  # type: ignore[arg-type]
    service = GuaraniImporterService(db_session)
    for name, raw in ordered:
        content = raw.decode("utf-8")
        _, skipped = await service.importar(detect_type(content), [content])
        assert skipped == 0, name

    egresado = next(
        p
        for p in pairs
        if p.carrera == "P" and gen._avance(p) == 100 and len(gen._aprobadas(p) & gen._complementarias(p.plan)) == 3
    )
    metrica = find_metric("avance")
    [total] = await metrica.run(db_session, {"alu": egresado.dni, "carrera": "P"})
    assert (total["aprobadas"], total["total"], total["porcentaje"]) == (26, 26, 100.0)
