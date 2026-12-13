"""A generated synthetic set (#186) imports without skips and reads right in the avance metric."""

from collections import Counter
from pathlib import Path

import gen_synthetic_data as gen
from analytika import find_metric
from db.models.alumno import Alumno
from db.models.alumno_carrera import AlumnoCarrera
from db.models.inscripcion_carrera import InscripcionCarrera
from db.models.plan_de_estudio import PlanDeEstudio
from sqlalchemy import event, func, select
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


async def test_inscripciones_carrera_import_coherent_with_alumnos(db_session: AsyncSession, tmp_path: Path) -> None:
    """#225: one aceptada per alumno with its fecha de ingreso, rejections stay out of the alumnos."""
    pairs = gen.generate(0.3, 186)
    inscripciones = gen.inscripciones_carrera(pairs, 0.3, 186)
    gen.write(pairs, inscripciones, tmp_path, "ts")
    files = [(f.name, f.read_bytes()) for f in tmp_path.glob("*.csv")]
    service = GuaraniImporterService(db_session)
    for name, raw in GuaraniUploadService(session_factory=None)._sort_by_dependency(files):  # type: ignore[arg-type]
        content = raw.decode("utf-8")
        _, skipped = await service.importar(detect_type(content), [content])
        assert skipped == 0, name

    ic = InscripcionCarrera
    assert await db_session.scalar(select(func.count()).select_from(ic)) == len(inscripciones)

    # Every alumno_carrera has its aceptada, linked to the alumno and with the same fecha de ingreso.
    sin_aceptada = await db_session.scalar(
        select(func.count())
        .select_from(AlumnoCarrera)
        .join(PlanDeEstudio, PlanDeEstudio.id == AlumnoCarrera.plan_id)
        .outerjoin(
            ic,
            (ic.alumno_id == AlumnoCarrera.alumno_id)
            & (ic.carrera_id == PlanDeEstudio.carrera_id)
            & (ic.estado == "aceptado")
            & (ic.fecha_ingreso == AlumnoCarrera.fecha_ingreso),
        )
        .where(ic.id.is_(None))
    )
    assert sin_aceptada == 0

    # Rejected then accepted in the same carrera: two or more inscripciones.
    reintentos = (
        select(ic.dni, ic.carrera_id)
        .group_by(ic.dni, ic.carrera_id)
        .having(func.bool_or(ic.estado == "rechazado") & func.bool_or(ic.estado == "aceptado"))
    )
    assert await db_session.scalar(select(func.count()).select_from(reintentos.subquery())) > 0

    # Metrics read alumnos and alumno_carrera: a person who was only rejected is in neither.
    solo_rechazados = {r["DNI"] for r in inscripciones} - {r["DNI"] for r in inscripciones if r["Estado"] == "Aceptado"}
    assert solo_rechazados
    assert not await db_session.scalar(select(func.count()).select_from(Alumno).where(Alumno.dni.in_(solo_rechazados)))
    [total] = (await find_metric("avance").run(db_session, {"carrera": "P"}))["tree"]
    assert total["count"] == sum(p.carrera == "P" for p in pairs)

    # Re-importing the same file does not duplicate.
    [raw] = [raw for name, raw in files if name.startswith("inscripciones_carrera")]
    assert await service.importar_inscripciones_carrera([raw.decode("utf-8")]) == (len(inscripciones), 0)
    assert await db_session.scalar(select(func.count()).select_from(ic)) == len(inscripciones)
