"""A generated synthetic set (#186) imports without skips and reads right in the avance metric."""

from collections import Counter
from pathlib import Path

import gen_synthetic_data as gen
from analytika import find_metric
from sqlalchemy import event
from sqlalchemy.ext.asyncio import AsyncSession

from app.importers.guarani.detector import detect_type
from app.services.guarani_importer import GuaraniImporterService
from app.services.guarani_upload_service import GuaraniUploadService


async def test_imports_without_skips_and_a_tpi_graduate_is_at_100(db_session: AsyncSession, tmp_path: Path) -> None:
    pairs = gen.generate(1.0, 186)
    gen.write(pairs, gen.inscripciones_carrera(pairs, 1.0, 186), tmp_path, "ts")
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
    hoja = await metrica.run(db_session, {"carrera": "P", "range": "90-100", "subrange": "90-100"})
    [total] = [f for f in hoja["alumnos"] if f["alu"] == egresado.dni and f["corte"] == "total"]
    assert (total["aprobadas"], total["total"], total["porcentaje"]) == (26, 26, 100.0)


async def test_avance_de_la_carrera_mas_grande_no_hace_una_query_por_alumno(
    db_session: AsyncSession, tmp_path: Path
) -> None:
    pairs = gen.generate(1.0, 186)
    gen.write(pairs, gen.inscripciones_carrera(pairs, 1.0, 186), tmp_path, "ts")
    files = [(f.name, f.read_bytes()) for f in tmp_path.glob("*.csv")]
    service = GuaraniImporterService(db_session)
    for _, raw in GuaraniUploadService(session_factory=None)._sort_by_dependency(files):  # type: ignore[arg-type]
        content = raw.decode("utf-8")
        await service.importar(detect_type(content), [content])
    carrera, poblacion = Counter(p.carrera for p in pairs).most_common(1)[0]

    queries: list[str] = []
    engine = db_session.bind.sync_engine
    listener = lambda *args: queries.append(args[2])  # noqa: E731
    event.listen(engine, "before_cursor_execute", listener)
    try:
        result = await find_metric("avance").run(
            db_session,
            {"carrera": carrera, "group_by": "nucleo", "group": "basico", "range": "0-15", "subrange": "0-10"},
        )
    finally:
        event.remove(engine, "before_cursor_execute", listener)

    [total] = (await find_metric("avance").run(db_session, {"carrera": carrera}))["tree"]
    assert total["count"] == poblacion
    assert "alumnos" in result
    # carrera, población, materias de sus planes y cursadas: fixed, whatever the size of the carrera.
    assert len(queries) <= 4, queries
