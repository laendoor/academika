import uuid
from typing import Self

from db.models.alumno import Alumno
from db.models.alumno_carrera import AlumnoCarrera
from db.models.cursada import Cursada
from db.models.inscripcion_carrera import InscripcionCarrera
from db.models.materia import Materia
from db.models.plan_de_estudio import PlanDeEstudio
from db.search import search_criteria
from sqlalchemy import ColumnElement, extract, func, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.errors import NotFoundError
from app.schemas.workspace import CursadaRowFilters, InscripcionCarreraFilters
from app.session import SessionDep
from app.utils.dates import PRIMER_MES_2C


class WorkspaceStudioService:
    def __init__(self, session: AsyncSession) -> None:
        self.session = session

    @classmethod
    def dep(cls, session: SessionDep) -> Self:
        return cls(session)

    async def list_estudiantes(
        self,
        skip: int = 0,
        limit: int = 20,
        carrera_id: uuid.UUID | None = None,
        estado_academico: str | None = None,
    ) -> tuple[int, list[Alumno]]:
        id_q = select(AlumnoCarrera.alumno_id).distinct()
        if carrera_id is not None:
            id_q = id_q.join(AlumnoCarrera.plan).where(PlanDeEstudio.carrera_id == carrera_id)
        if estado_academico is not None:
            id_q = id_q.where(AlumnoCarrera.estado_academico == estado_academico)
        total = await self.session.scalar(select(func.count()).select_from(id_q.subquery())) or 0

        id_q = id_q.order_by(AlumnoCarrera.alumno_id).offset(skip).limit(limit)
        id_result = await self.session.execute(id_q)
        alumno_ids = [r[0] for r in id_result]

        if not alumno_ids:
            return total, []

        stmt = (
            select(Alumno)
            .where(Alumno.id.in_(alumno_ids))
            .options(selectinload(Alumno.carreras).selectinload(AlumnoCarrera.plan).selectinload(PlanDeEstudio.carrera))
            .order_by(Alumno.apellido, Alumno.nombre)
        )
        result = await self.session.execute(stmt)
        return total, list(result.scalars().all())

    async def list_materias(self, skip: int = 0, limit: int = 20) -> tuple[int, list[Materia]]:
        total = await self.session.scalar(select(func.count()).select_from(Materia)) or 0

        stmt = (
            select(Materia)
            .options(selectinload(Materia.planes).selectinload(PlanDeEstudio.carrera))
            .order_by(Materia.nombre)
            .offset(skip)
            .limit(limit)
        )
        result = await self.session.execute(stmt)
        return total, list(result.scalars().all())

    async def list_cursadas(self, filters: CursadaRowFilters) -> tuple[int, list[Cursada]]:
        criteria = []
        if filters.carrera_id is not None:
            criteria.append(Cursada.carrera_id == filters.carrera_id)
        if filters.alumno:
            criteria.extend(search_criteria(Alumno.search_term, filters.alumno))
        if filters.materia:
            criteria.extend(search_criteria(Materia.search_term, filters.materia))
        if filters.anio is not None:
            criteria.append(Cursada.anio == filters.anio)
        if filters.cuatrimestre is not None:
            criteria.append(Cursada.cuatrimestre == filters.cuatrimestre)
        if filters.estado_cursada:
            criteria.append(Cursada.estado_cursada.in_(filters.estado_cursada))
        if filters.tipo_cursada is not None:
            criteria.append(Cursada.tipo_cursada == filters.tipo_cursada)

        id_stmt = select(Cursada.id).join(Cursada.alumno).join(Cursada.materia).where(*criteria)
        total = await self.session.scalar(select(func.count()).select_from(id_stmt.subquery())) or 0
        return total, await self._fetch_cursadas(criteria, filters.skip, filters.limit)

    async def _fetch_cursadas(self, criteria: list[ColumnElement[bool]], skip: int, limit: int) -> list[Cursada]:
        stmt = (
            select(Cursada)
            .join(Cursada.alumno)
            .join(Cursada.materia)
            .where(*criteria)
            .options(*_CURSADA_REFS)
            .order_by(*_CURSADA_ORDER)
            .offset(skip)
            .limit(limit)
        )
        result = await self.session.execute(stmt)
        return list(result.scalars().all())

    async def list_inscripciones_carrera(
        self, filters: InscripcionCarreraFilters
    ) -> tuple[int, list[InscripcionCarrera]]:
        ic = InscripcionCarrera
        criteria: list[ColumnElement[bool]] = []
        if filters.carrera_id is not None:
            criteria.append(ic.carrera_id == filters.carrera_id)
        if filters.estado is not None:
            criteria.append(ic.estado == filters.estado)
        if filters.anio is not None:
            criteria.append(extract("year", func.coalesce(ic.fecha_ingreso, ic.fecha_inscripcion)) == filters.anio)
        if filters.cuatrimestre is not None:
            # Same cut as date_to_year_term(): July onwards is 2C. No ingreso, no term.
            mes = extract("month", ic.fecha_ingreso)
            criteria.append(mes >= PRIMER_MES_2C if filters.cuatrimestre == "2C" else mes < PRIMER_MES_2C)

        total = await self.session.scalar(select(func.count()).select_from(ic).where(*criteria)) or 0
        stmt = (
            select(ic)
            .where(*criteria)
            .options(selectinload(ic.alumno), selectinload(ic.carrera), selectinload(ic.plan))
            .order_by(ic.fecha_inscripcion.desc(), ic.dni, ic.id)
            .offset(filters.skip)
            .limit(filters.limit)
        )
        return total, list((await self.session.execute(stmt)).scalars().all())

    async def get_estudiante_detalle(self, alumno_id: uuid.UUID) -> tuple[Alumno, list[Cursada]]:
        stmt = (
            select(Alumno)
            .where(Alumno.id == alumno_id)
            .options(selectinload(Alumno.carreras).selectinload(AlumnoCarrera.plan).selectinload(PlanDeEstudio.carrera))
        )
        alumno = (await self.session.execute(stmt)).scalar_one_or_none()
        if alumno is None:
            raise NotFoundError("alumnos", alumno_id)

        cursadas = await self._fetch_cursadas([Cursada.alumno_id == alumno_id], 0, _HISTORIAL_LIMIT)
        return alumno, cursadas


# shortcut: historial del modal topeado en 200 filas (un plan de grado ronda 40);
# paginar el modal si alguna carrera pasa ese techo.
_HISTORIAL_LIMIT = 200

_CURSADA_REFS = (
    selectinload(Cursada.alumno),
    selectinload(Cursada.materia),
    selectinload(Cursada.carrera),
)

_CURSADA_ORDER = (
    Cursada.anio.desc(),
    Cursada.cuatrimestre.desc(),
    Materia.nombre,
    Cursada.id,
)
