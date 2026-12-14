import logging
import uuid
from collections import defaultdict
from typing import Self

from analytika.planes import PlanCourse, cuatrimestre_cycles
from db.base import generate_uuid
from db.models.alumno import Alumno
from db.models.alumno_carrera import AlumnoCarrera
from db.models.carrera import Carrera
from db.models.correlativa import Correlativa
from db.models.cursada import Cursada
from db.models.inscripcion_carrera import InscripcionCarrera
from db.models.materia import Materia
from db.models.plan_cuatrimestre import PlanCuatrimestre
from db.models.plan_de_estudio import PlanDeEstudio
from db.models.planes_materias import planes_materias
from sqlalchemy import delete, func, select, update
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.ext.asyncio import AsyncSession

from app.importers.guarani.detector import GuaraniSheetType
from app.importers.guarani.parsers import (
    parse_courses,
    parse_degree_enrollments,
    parse_degrees,
    parse_enrollment_history,
    parse_enrollments,
    parse_prerequisites,
    parse_students,
    parse_study_plan_courses,
)
from app.importers.guarani.types import (
    CourseRow,
    DegreeEnrollmentRow,
    DegreeRow,
    EnrollmentHistoryRow,
    EnrollmentRow,
    PrerequisiteRow,
    StudentRow,
    StudyPlanCourseRow,
)
from app.session import SessionDep
from app.utils.dates import date_to_year_term

logger = logging.getLogger(__name__)

_SKIP_SAMPLE_MAX = 50

_RESULT_TO_STATUS: dict[str, str] = {
    "I": "inscripto",
    "P": "promocionado",
    "A": "aprobado",
    "D": "desaprobado",
    "R": "regular",
    "PA": "pendiente_aprobacion",
}


# 14 columns per row stays far under asyncpg's 32767 bind parameters.
_UPSERT_CHUNK = 1000


def _result_to_status(result: str) -> str:
    code = result.strip().upper()
    return _RESULT_TO_STATUS.get(code, "__unknown__")


class GuaraniImporterService:
    def __init__(self, session: AsyncSession) -> None:
        self.session = session
        self.skip_sample: list[str] = []

    @classmethod
    def dep(cls, session: SessionDep) -> Self:
        return cls(session)

    def _skip(self, fmt: str, *args: object) -> None:
        """Descarta una fila: log + muestra para trazabilidad (con cap, es logging)."""
        reason = fmt % args if args else fmt
        logger.warning("%s", reason)
        if len(self.skip_sample) < _SKIP_SAMPLE_MAX:
            self.skip_sample.append(reason)

    async def importar(self, sheet_type: GuaraniSheetType, contents: list[str]) -> tuple[int, int]:
        self.skip_sample = []
        method = {
            GuaraniSheetType.CARRERAS: self.importar_carreras,
            GuaraniSheetType.MATERIAS: self.importar_materias,
            GuaraniSheetType.PLANES: self.importar_planes,
            GuaraniSheetType.CORRELATIVAS: self.importar_correlativas,
            GuaraniSheetType.ALUMNOS: self.importar_alumnos,
            GuaraniSheetType.HISTORIAL_CURSADAS: self.importar_historial_cursadas,
            GuaraniSheetType.INSCRIPCIONES: self.importar_inscripciones,
            GuaraniSheetType.INSCRIPCIONES_CARRERA: self.importar_inscripciones_carrera,
        }[sheet_type]
        return await method(contents)

    async def importar_carreras(self, contents: list[str]) -> tuple[int, int]:
        rows: list[DegreeRow] = []
        for content in contents:
            rows.extend(parse_degrees(content))
        return await self._upsert_carreras(rows)

    async def importar_materias(self, contents: list[str]) -> tuple[int, int]:
        rows: list[CourseRow] = []
        for content in contents:
            rows.extend(parse_courses(content))
        return await self._upsert_materias(rows)

    async def importar_planes(self, contents: list[str]) -> tuple[int, int]:
        rows: list[StudyPlanCourseRow] = []
        for content in contents:
            rows.extend(parse_study_plan_courses(content))
        return await self._upsert_planes(rows)

    async def importar_correlativas(self, contents: list[str]) -> tuple[int, int]:
        rows: list[PrerequisiteRow] = []
        for content in contents:
            rows.extend(parse_prerequisites(content))
        return await self._upsert_correlativas(rows)

    async def importar_alumnos(self, contents: list[str]) -> tuple[int, int]:
        rows: list[StudentRow] = []
        for content in contents:
            rows.extend(parse_students(content))
        return await self._upsert_alumnos(rows)

    async def importar_historial_cursadas(self, contents: list[str]) -> tuple[int, int]:
        rows: list[EnrollmentHistoryRow] = []
        for content in contents:
            rows.extend(parse_enrollment_history(content))
        return await self._upsert_historial_cursadas(rows)

    async def importar_inscripciones(self, contents: list[str]) -> tuple[int, int]:
        rows: list[EnrollmentRow] = []
        for content in contents:
            rows.extend(parse_enrollments(content))
        return await self._upsert_cursadas(rows)

    async def importar_inscripciones_carrera(self, contents: list[str]) -> tuple[int, int]:
        rows: list[DegreeEnrollmentRow] = []
        invalid = 0
        for content in contents:
            parsed, reasons = parse_degree_enrollments(content)
            rows.extend(parsed)
            for reason in reasons:
                self._skip("import_degree_enrollments: %s", reason)
            invalid += len(reasons)
        upserted, skipped = await self._upsert_inscripciones_carrera(rows)
        return upserted, skipped + invalid

    async def _upsert_inscripciones_carrera(self, rows: list[DegreeEnrollmentRow]) -> tuple[int, int]:
        carreras = await self._fetch_carreras()
        planes = await self._fetch_planes()
        alumnos = await self._fetch_alumnos()
        existing = await self.session.execute(
            select(InscripcionCarrera.dni, InscripcionCarrera.carrera_id, InscripcionCarrera.fecha_inscripcion).where(
                InscripcionCarrera.estado == "aceptado"
            )
        )
        # (dni, carrera_id) -> fecha_inscripcion of its only aceptada; re-importing the same row stays an upsert.
        aceptadas = {(dni, carrera_id): fecha for dni, carrera_id, fecha in existing.all()}

        upserted = 0
        skipped = 0
        # Non-aceptadas first (stable sort): a downgrade frees its slot, in the dict and in the
        # partial unique index, before any aceptada of the same file claims it.
        for row in sorted(rows, key=lambda r: r.status == "aceptado"):
            carrera = carreras.get(row.degree_code)
            plan = planes.get((carrera.id, row.plan_year)) if carrera else None
            if carrera is None or plan is None:
                self._skip(
                    "import_degree_enrollments: carrera '%s' plan %s not found — skipping doc_id=%s",
                    row.degree_code,
                    row.plan_year,
                    row.doc_id,
                )
                skipped += 1
                continue

            key = (row.doc_id, carrera.id)
            if row.status != "aceptado" and aceptadas.get(key) == row.enrolled_on:
                del aceptadas[key]  # this row downgrades the stored aceptada
            elif row.status == "aceptado":
                previous = aceptadas.setdefault(key, row.enrolled_on)
                if previous != row.enrolled_on:
                    self._skip(
                        "import_degree_enrollments: doc_id=%s already accepted in '%s' on %s — skipping %s",
                        row.doc_id,
                        row.degree_code,
                        previous,
                        row.enrolled_on,
                    )
                    skipped += 1
                    continue

            alumno = alumnos.get(row.doc_id) if row.status == "aceptado" else None
            values = {
                "carrera_id": carrera.id,
                "plan_id": plan.id,
                "alumno_id": alumno.id if alumno else None,
                "fecha_ingreso": row.admitted_on,
                "estado": row.status,
            }
            stmt = (
                insert(InscripcionCarrera)
                .values(id=generate_uuid(), dni=row.doc_id, fecha_inscripcion=row.enrolled_on, **values)
                .on_conflict_do_update(
                    constraint="uq_inscripcion_carrera_dni_fecha",
                    set_={**values, "updated_at": func.now()},
                )
            )
            await self.session.execute(stmt)
            upserted += 1

        await self.session.commit()
        return upserted, skipped

    async def _upsert_alumnos(self, rows: list[StudentRow]) -> tuple[int, int]:
        carreras = await self._fetch_carreras()
        planes = await self._fetch_planes()

        upserted = 0
        skipped = 0

        for row in rows:
            carrera = carreras.get(row.degree_code)
            if carrera is None:
                self._skip("import_students: carrera '%s' not found — skipping doc_id=%s", row.degree_code, row.doc_id)
                skipped += 1
                continue

            plan = planes.get((carrera.id, row.study_plan_year))
            if plan is None:
                self._skip(
                    "import_students: plan year=%s not found for carrera '%s' — skipping enrollment for doc_id=%s",
                    row.study_plan_year,
                    row.degree_code,
                    row.doc_id,
                )
                skipped += 1
                continue

            alumno_id = generate_uuid()
            stmt_alumno = (
                insert(Alumno)
                .values(
                    id=alumno_id,
                    dni=row.doc_id,
                    legajo=row.unq_id,
                    nombre=row.first_name,
                    apellido=row.last_name,
                    email=row.email,
                )
                .on_conflict_do_update(
                    index_elements=["dni"],
                    set_={
                        "legajo": row.unq_id,
                        "nombre": row.first_name,
                        "apellido": row.last_name,
                        "email": row.email,
                        "updated_at": func.now(),
                    },
                )
                .returning(Alumno.id)
            )
            result = await self.session.execute(stmt_alumno)
            alumno_id = result.scalar_one()

            stmt_carrera = (
                insert(AlumnoCarrera)
                .values(
                    alumno_id=alumno_id,
                    plan_id=plan.id,
                    fecha_ingreso=row.enrolled_at,
                    estado_academico="alumno_regular",
                )
                .on_conflict_do_update(
                    index_elements=["alumno_id", "plan_id"],
                    set_={  # estado_academico intentionally absent: preserve manual overrides
                        "fecha_ingreso": row.enrolled_at,
                        "updated_at": func.now(),
                    },
                )
            )
            await self.session.execute(stmt_carrera)
            upserted += 1

        await self.session.commit()
        return upserted, skipped

    async def _upsert_historial_cursadas(self, rows: list[EnrollmentHistoryRow]) -> tuple[int, int]:
        alumnos = await self._fetch_alumnos()
        materias = await self._fetch_materias()
        carreras = await self._fetch_carreras()

        upserted = 0
        skipped = 0
        values: dict[tuple[object, ...], dict[str, object]] = {}

        for row in rows:
            alumno = alumnos.get(row.doc_id)
            materia = materias.get(row.course_code)
            carrera = carreras.get(row.degree_code)

            if alumno is None or materia is None or carrera is None:
                self._skip(
                    "import_enrollment_history: missing refs — skipping doc_id=%s course=%s degree=%s",
                    row.doc_id,
                    row.course_code,
                    row.degree_code,
                )
                skipped += 1
                continue

            anio, cuatrimestre = date_to_year_term(row.enrollment_date)
            estado = _result_to_status(row.result)
            # Same key twice in one statement makes ON CONFLICT fail: the last row wins, as row by row did,
            # and a later row without credits keeps the earlier ones.
            key = (alumno.id, materia.id, carrera.id, anio, cuatrimestre)
            credits = row.credits if row.credits is not None else values.get(key, {}).get("creditos")
            values[key] = {
                "id": generate_uuid(),
                "alumno_id": alumno.id,
                "materia_id": materia.id,
                "carrera_id": carrera.id,
                "anio": anio,
                "cuatrimestre": cuatrimestre,
                "tipo_cursada": row.enrollment_type,
                "estado_cursada": estado,
                "nota": row.grade,
                "fecha_inscripcion": row.enrollment_date,
                "es_regular": row.is_regular,
                "tipo_aprobacion": row.approval_type,
                "anio_plan": row.plan_year,
                "creditos": credits,
            }
            upserted += 1

        rows_to_upsert = list(values.values())
        for start in range(0, len(rows_to_upsert), _UPSERT_CHUNK):
            stmt = insert(Cursada).values(rows_to_upsert[start : start + _UPSERT_CHUNK])
            await self.session.execute(
                stmt.on_conflict_do_update(
                    constraint="uq_cursada_alumno_materia_carrera_cuatrimestre",
                    set_={
                        "estado_cursada": stmt.excluded.estado_cursada,
                        "nota": stmt.excluded.nota,
                        "fecha_inscripcion": stmt.excluded.fecha_inscripcion,
                        "es_regular": stmt.excluded.es_regular,
                        "tipo_aprobacion": stmt.excluded.tipo_aprobacion,
                        "anio_plan": stmt.excluded.anio_plan,
                        # A row without credits keeps the stored ones.
                        "creditos": func.coalesce(stmt.excluded.creditos, Cursada.creditos),
                        "updated_at": func.now(),
                    },
                )
            )

        await self.session.commit()
        return upserted, skipped

    async def _upsert_cursadas(self, rows: list[EnrollmentRow]) -> tuple[int, int]:
        alumnos = await self._fetch_alumnos()
        materias = await self._fetch_materias()
        carreras = await self._fetch_carreras()

        upserted = 0
        skipped = 0

        for row in rows:
            alumno = alumnos.get(row.doc_id)
            materia = materias.get(row.course_code)
            carrera = carreras.get(row.degree_code)

            if alumno is None or materia is None or carrera is None:
                self._skip(
                    "import_enrollments: missing refs — skipping doc_id=%s course=%s degree=%s",
                    row.doc_id,
                    row.course_code,
                    row.degree_code,
                )
                skipped += 1
                continue

            anio, cuatrimestre = date_to_year_term(row.enrollment_date)

            stmt = (
                insert(Cursada)
                .values(
                    id=generate_uuid(),
                    alumno_id=alumno.id,
                    materia_id=materia.id,
                    carrera_id=carrera.id,
                    anio=anio,
                    cuatrimestre=cuatrimestre,
                    comision=row.section,
                    tipo_cursada="regular",
                    estado_cursada="inscripto",
                    fecha_inscripcion=row.enrollment_date,
                )
                .on_conflict_do_update(
                    constraint="uq_cursada_alumno_materia_carrera_cuatrimestre",
                    set_={
                        "comision": row.section,
                        "fecha_inscripcion": row.enrollment_date,
                        "updated_at": func.now(),
                    },
                )
            )
            await self.session.execute(stmt)
            upserted += 1

        await self.session.commit()
        return upserted, skipped

    async def _upsert_carreras(self, rows: list[DegreeRow]) -> tuple[int, int]:
        for row in rows:
            stmt = (
                insert(Carrera)
                .values(id=generate_uuid(), codigo=row.code, nombre=row.name)
                .on_conflict_do_update(
                    index_elements=["codigo"],
                    set_={"nombre": row.name, "updated_at": func.now()},
                )
            )
            await self.session.execute(stmt)
        await self.session.commit()
        return len(rows), 0

    async def _upsert_materias(self, rows: list[CourseRow]) -> tuple[int, int]:
        for row in rows:
            stmt = (
                insert(Materia)
                .values(id=generate_uuid(), codigo=row.code, nombre=row.name, sigla=row.abbreviation)
                .on_conflict_do_update(
                    index_elements=["codigo"],
                    set_={"nombre": row.name, "sigla": row.abbreviation, "updated_at": func.now()},
                )
            )
            await self.session.execute(stmt)
        await self.session.commit()
        return len(rows), 0

    async def _upsert_planes(self, rows: list[StudyPlanCourseRow]) -> tuple[int, int]:
        carreras = await self._fetch_carreras()
        materias = await self._fetch_materias()

        seen: set[tuple[str, int]] = set()
        for row in rows:
            carrera = carreras.get(row.degree_code)
            if carrera is None:
                continue
            key = (row.degree_code, row.plan_year)
            if key in seen:
                continue
            seen.add(key)
            stmt = (
                insert(PlanDeEstudio)
                .values(
                    id=generate_uuid(),
                    carrera_id=carrera.id,
                    nombre=f"Plan {row.plan_year}",
                    anio=row.plan_year,
                )
                .on_conflict_do_update(
                    constraint="uq_plan_carrera_anio",
                    set_={"updated_at": func.now()},
                )
            )
            await self.session.execute(stmt)
        await self.session.flush()

        planes = await self._fetch_planes()
        upserted = 0
        skipped = 0
        courses_by_plan: dict[uuid.UUID, list[PlanCourse]] = defaultdict(list)

        for row in rows:
            carrera = carreras.get(row.degree_code)
            materia = materias.get(row.course_code)
            if carrera is None or materia is None:
                self._skip(
                    "import_study_plans: missing refs — skipping degree=%s course=%s",
                    row.degree_code,
                    row.course_code,
                )
                skipped += 1
                continue
            plan = planes.get((carrera.id, row.plan_year))
            if plan is None:
                self._skip(
                    "import_study_plans: plan not found after upsert — degree=%s year=%d",
                    row.degree_code,
                    row.plan_year,
                )
                skipped += 1
                continue
            link = insert(planes_materias).values(
                plan_id=plan.id, materia_id=materia.id, nucleo=row.nucleo, cuatrimestre=row.cuatrimestre
            )
            # The plan's row is the only source of its núcleo and cuatrimestre, so a re-import overwrites them.
            link = link.on_conflict_do_update(
                index_elements=["plan_id", "materia_id"],
                set_={"nucleo": link.excluded.nucleo, "cuatrimestre": link.excluded.cuatrimestre},
            )
            await self.session.execute(link)
            await self._update_materia_from_plan(materia.id, row)
            courses_by_plan[plan.id].append(PlanCourse(row.course_code, row.cuatrimestre, row.nucleo))
            upserted += 1

        for plan_id, courses in courses_by_plan.items():
            await self._replace_cuatrimestres(plan_id, courses)
        await self.session.commit()
        return upserted, skipped

    async def _replace_cuatrimestres(self, plan_id: uuid.UUID, courses: list[PlanCourse]) -> None:
        # Derived from the plan's rows as a whole, so a re-import rebuilds them instead of merging.
        await self.session.execute(delete(PlanCuatrimestre).where(PlanCuatrimestre.plan_id == plan_id))
        cuatrimestres = cuatrimestre_cycles(courses)
        if cuatrimestres:
            await self.session.execute(
                insert(PlanCuatrimestre).values([{"plan_id": plan_id, **cycle._asdict()} for cycle in cuatrimestres])
            )

    async def _update_materia_from_plan(self, materia_id: uuid.UUID, row: StudyPlanCourseRow) -> None:
        fields: dict[str, object] = {}
        if row.area is not None:
            fields["area"] = row.area
        if row.creditos is not None:
            fields["creditos"] = row.creditos
        if fields:
            fields["updated_at"] = func.now()
            await self.session.execute(update(Materia).where(Materia.id == materia_id).values(**fields))

    async def _upsert_correlativas(self, rows: list[PrerequisiteRow]) -> tuple[int, int]:
        materias = await self._fetch_materias()

        upserted = 0
        skipped = 0

        for row in rows:
            materia = materias.get(row.course_code)
            if materia is None:
                self._skip("import_prerequisites: materia not found — code=%s", row.course_code)
                skipped += 1
                continue

            # required_codes overwrite recommended_codes when a code appears in both
            prereqs: dict[str, bool] = {code: False for code in row.recommended_codes}
            prereqs.update({code: True for code in row.required_codes})
            for prereq_code, es_obligatoria in prereqs.items():
                prereq = materias.get(prereq_code)
                if prereq is None:
                    self._skip("_upsert_correlativas: materia requerida not found — code=%s", prereq_code)
                    skipped += 1
                    continue
                stmt = (
                    insert(Correlativa)
                    .values(
                        materia_id=materia.id,
                        requisito_id=prereq.id,
                        es_obligatoria=es_obligatoria,
                    )
                    .on_conflict_do_update(
                        index_elements=["materia_id", "requisito_id"],
                        set_={"es_obligatoria": es_obligatoria, "updated_at": func.now()},
                    )
                )
                await self.session.execute(stmt)
                upserted += 1

        await self.session.commit()
        return upserted, skipped

    async def _fetch_carreras(self) -> dict[str, Carrera]:
        result = await self.session.execute(select(Carrera))
        return {c.codigo: c for c in result.scalars().all()}

    async def _fetch_planes(self) -> dict[tuple[uuid.UUID, int], PlanDeEstudio]:
        result = await self.session.execute(select(PlanDeEstudio))
        return {(p.carrera_id, p.anio): p for p in result.scalars().all()}

    async def _fetch_alumnos(self) -> dict[str, Alumno]:
        result = await self.session.execute(select(Alumno))
        return {a.dni: a for a in result.scalars().all()}

    async def _fetch_materias(self) -> dict[str, Materia]:
        result = await self.session.execute(select(Materia))
        return {m.codigo: m for m in result.scalars().all()}
