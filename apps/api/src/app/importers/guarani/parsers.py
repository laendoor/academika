import csv
import io
import logging
import unicodedata

from db.models.inscripcion_carrera import ESTADOS_INSCRIPCION

from app.utils.csv import parse_csv
from app.utils.dates import parse_date
from app.utils.strings import is_integer, or_none

from .types import (
    CourseRow,
    DegreeEnrollmentRow,
    DegreeRow,
    EnrollmentHistoryRow,
    EnrollmentRow,
    PrerequisiteRow,
    StudentRow,
    StudyPlanCourseRow,
)

logger = logging.getLogger(__name__)


def parse_degrees(content: str) -> list[DegreeRow]:
    def _row(row: list[str]) -> DegreeRow:
        code, name, _fecha = row
        return DegreeRow(code=code.strip(), name=name.strip())

    return parse_csv(content, _row)


def parse_courses(content: str) -> list[CourseRow]:
    def _row(row: list[str]) -> CourseRow:
        _degree_code, _plan_year, code, name, abbreviation = row
        return CourseRow(
            code=code.strip(),
            name=name.strip(),
            abbreviation=or_none(abbreviation),
        )

    return parse_csv(content, _row, has_header=False)


def parse_study_plan_courses(content: str) -> list[StudyPlanCourseRow]:
    def _row(row: list[str]) -> StudyPlanCourseRow:
        degree_code, plan_year_str, cuatrimestre_str, nucleo_str, area_str, course_code, creditos_str, _nombre = row[:8]
        return StudyPlanCourseRow(
            degree_code=degree_code.strip(),
            plan_year=int(plan_year_str.strip()),
            course_code=course_code.strip(),
            nucleo=_normalize_nucleo(or_none(nucleo_str), or_none(area_str)),
            area=or_none(area_str),
            creditos=_parse_creditos(creditos_str),
            cuatrimestre=_parse_cuatrimestre(cuatrimestre_str),
        )

    return parse_csv(content, _row)


def _parse_cuatrimestre(value: str) -> int | None:
    text = value.strip()
    if not text:
        return None
    if is_integer(text) and (n := int(text)) > 0:
        return n
    logger.warning("cuatrimestre inválido '%s' — se ignora", text)
    return None


def _parse_creditos(value: str) -> int | None:
    text = value.strip()
    if not text:
        return None
    if is_integer(text):
        return int(text)
    logger.warning("crédito no numérico '%s' — se ignora", text)
    return None


# Acoplado al seed lkp_nucleo_carrera (seeds/sql/reference/01_lkp.sql): toda key nueva va en ambos lados.
_NUCLEO_KEYS = {"introductorio", "basico", "avanzado", "complementario", "orientacion", "taller"}
# Guaraní exports one-letter codes; C is the elective (optativa) núcleo.
_NUCLEO_CODES = {"i": "introductorio", "b": "basico", "a": "avanzado", "c": "complementario"}


def _normalize_nucleo(value: str | None, area: str | None) -> str | None:
    # The export marks talleres by area, whatever núcleo code the row carries.
    if area is not None and _ascii_key(area) == "taller":
        return "taller"
    if value is None:
        return None
    key = _ascii_key(value)
    key = _NUCLEO_CODES.get(key, key)
    if key in _NUCLEO_KEYS:
        return key
    logger.warning("núcleo desconocido '%s' — se ignora", value)
    return None


def _ascii_key(value: str) -> str:
    return unicodedata.normalize("NFKD", value.strip().lower()).encode("ascii", "ignore").decode()


def parse_prerequisites(content: str) -> list[PrerequisiteRow]:
    def _split_codes(value: str) -> list[str]:
        return [c.strip() for c in value.strip().split(",") if c.strip()]

    def _row(row: list[str]) -> PrerequisiteRow:
        degree_code, plan_year_str, course_code, obligatorias_str, recomendadas_str = row[:5]
        return PrerequisiteRow(
            degree_code=degree_code.strip(),
            plan_year=int(plan_year_str.strip()),
            course_code=course_code.strip(),
            required_codes=_split_codes(obligatorias_str),
            recommended_codes=_split_codes(recomendadas_str),
        )

    return parse_csv(content, _row)


def parse_students(content: str) -> list[StudentRow]:
    def _row(row: list[str]) -> StudentRow:
        internal_id, doc_id, last_name, first_name, email, date_str, degree_code, plan_year_str = row
        return StudentRow(
            doc_id=doc_id.strip(),
            unq_id=or_none(internal_id),
            first_name=first_name.strip(),
            last_name=last_name.strip(),
            email=or_none(email),
            degree_code=degree_code.strip(),
            study_plan_year=int(plan_year_str.strip()),
            enrolled_at=parse_date(date_str),
        )

    return parse_csv(content, _row)


def parse_enrollment_history(content: str) -> list[EnrollmentHistoryRow]:
    def _row(row: list[str]) -> EnrollmentHistoryRow:
        (
            _internal_id,
            doc_id,
            degree_code,
            is_regular_str,
            quality,
            course_code,
            _course_name,
            date_str,
            result,
            grade_str,
            approval_type_str,
            credits_str,
            _promo_record,
            _exam_record,
            plan_year_str,
        ) = row
        enrollment_type = "libre" if quality.strip() == "L" else "regular"
        return EnrollmentHistoryRow(
            doc_id=doc_id.strip(),
            degree_code=degree_code.strip(),
            course_code=course_code.strip(),
            is_regular=or_none(is_regular_str),
            enrollment_type=enrollment_type,
            result=result.strip(),
            grade=or_none(grade_str),
            approval_type=or_none(approval_type_str),
            credits=int(credits_str.strip()) if credits_str.strip() else None,
            plan_year=int(plan_year_str.strip()) if plan_year_str.strip() else None,
            enrollment_date=parse_date(date_str),
        )

    return parse_csv(content, _row)


def parse_enrollments(content: str) -> list[EnrollmentRow]:
    def _row(row: list[str]) -> EnrollmentRow:
        degree_code, doc_id, _internal_id, course_code, section_str, date_str = row
        return EnrollmentRow(
            doc_id=doc_id.strip(),
            degree_code=degree_code.strip(),
            course_code=course_code.strip(),
            section=or_none(section_str),
            enrollment_date=parse_date(date_str),
        )

    return parse_csv(content, _row)


_DEGREE_ENROLLMENT_COLUMNS = (
    "dni",
    "nombre completo",
    "codigo_carrera",
    "plan",
    "fecha_inscripcion",
    "fecha_ingreso",
    "estado",
)


def parse_degree_enrollments(content: str) -> tuple[list[DegreeEnrollmentRow], list[str]]:
    """Returns the valid rows and one reason per invalid row, so the importer can count them as skipped.

    Columns are read by name. A missing column fails the whole file with ValueError.
    """
    reader = csv.reader(io.StringIO(content), delimiter=";")
    header = [c.strip().lower() for c in next(reader, [])]
    missing = [c for c in _DEGREE_ENROLLMENT_COLUMNS if c not in header]
    if missing:
        raise ValueError(f"faltan columnas: {', '.join(missing)}")
    idx = {c: header.index(c) for c in _DEGREE_ENROLLMENT_COLUMNS}

    rows: list[DegreeEnrollmentRow] = []
    invalid: list[str] = []
    for line, raw in enumerate(reader, start=2):
        if not any(cell.strip() for cell in raw):
            continue
        try:
            status = raw[idx["estado"]].strip().lower()
            if status not in ESTADOS_INSCRIPCION:
                raise ValueError(f"estado desconocido '{raw[idx['estado']].strip()}'")
            doc_id = raw[idx["dni"]].strip()
            if not doc_id:
                raise ValueError("DNI vacío")
            admitted = raw[idx["fecha_ingreso"]].strip()
            rows.append(
                DegreeEnrollmentRow(
                    doc_id=doc_id,
                    degree_code=raw[idx["codigo_carrera"]].strip(),
                    plan_year=int(raw[idx["plan"]].strip()),
                    enrolled_on=parse_date(raw[idx["fecha_inscripcion"]]),
                    admitted_on=parse_date(admitted) if admitted else None,
                    status=status,
                )
            )
        except (ValueError, IndexError, TypeError) as e:
            invalid.append(f"fila {line}: {e}")
    return rows, invalid
