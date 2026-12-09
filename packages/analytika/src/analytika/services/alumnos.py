import uuid
from typing import Any

from db.models.alumno import Alumno
from db.models.alumno_carrera import AlumnoCarrera
from db.models.carrera import Carrera
from db.models.plan_de_estudio import PlanDeEstudio
from sqlalchemy import Select, func, select
from sqlalchemy.ext.asyncio import AsyncSession

from analytika.utils.fechas import parse_year


class AlumnoService:
    def __init__(self, session: AsyncSession) -> None:
        self.session = session

    async def find_by_dni(self, dni: str) -> Alumno | None:
        return await self.session.scalar(select(Alumno).where(Alumno.dni == dni))

    async def poblacion(self, carrera_id: uuid.UUID) -> list[Any]:
        """Alumnos de una carrera en una query, cada uno con un plan: el vigente y, si hay varios, el más nuevo."""
        stmt = (
            select(
                Alumno.id,
                Alumno.dni,
                Alumno.apellido,
                Alumno.nombre,
                PlanDeEstudio.id.label("plan_id"),
                PlanDeEstudio.anio.label("plan_anio"),
                AlumnoCarrera.fecha_ingreso,
            )
            .join(AlumnoCarrera, AlumnoCarrera.alumno_id == Alumno.id)
            .join(PlanDeEstudio, AlumnoCarrera.plan_id == PlanDeEstudio.id)
            .where(PlanDeEstudio.carrera_id == carrera_id)
            .order_by(Alumno.id, PlanDeEstudio.vigente.desc(), PlanDeEstudio.anio.desc())
        )
        elegidos: dict[uuid.UUID, Any] = {}
        for row in (await self.session.execute(stmt)).all():
            elegidos.setdefault(row.id, row)
        return list(elegidos.values())

    async def planes(self, alumno_id: uuid.UUID, carrera: str | None = None) -> dict[str, Any]:
        """Plan `(id, anio)` por código de carrera, como `poblacion`: el vigente o, si hay varios, el más nuevo."""
        stmt = (
            select(Carrera.codigo, PlanDeEstudio.id, PlanDeEstudio.anio)
            .join(PlanDeEstudio, PlanDeEstudio.carrera_id == Carrera.id)
            .join(AlumnoCarrera, AlumnoCarrera.plan_id == PlanDeEstudio.id)
            .where(AlumnoCarrera.alumno_id == alumno_id)
            .order_by(Carrera.codigo, PlanDeEstudio.vigente.desc(), PlanDeEstudio.anio.desc())
        )
        if carrera is not None:
            stmt = stmt.where(Carrera.codigo == carrera)
        elegidos: dict[str, Any] = {}
        for row in (await self.session.execute(stmt)).all():
            elegidos.setdefault(row.codigo, row)
        return elegidos

    @staticmethod
    def pares_cohorte_query(
        carrera: str | None, ingreso: str | None, estado: str | None, plan: str | None
    ) -> Select[tuple[uuid.UUID, uuid.UUID]]:
        """Pares (alumno, carrera) que matchean los filtros de una cohorte."""
        stmt = (
            select(AlumnoCarrera.alumno_id, PlanDeEstudio.carrera_id)
            .join(PlanDeEstudio, AlumnoCarrera.plan_id == PlanDeEstudio.id)
            .distinct()
        )
        if carrera is not None:
            stmt = stmt.join(Carrera, PlanDeEstudio.carrera_id == Carrera.id).where(Carrera.codigo == carrera)
        if ingreso is not None:
            stmt = stmt.where(func.extract("year", AlumnoCarrera.fecha_ingreso) == parse_year(ingreso, "ingreso"))
        if estado is not None:
            stmt = stmt.where(AlumnoCarrera.estado_academico == estado)
        if plan is not None:
            stmt = stmt.where(PlanDeEstudio.anio == parse_year(plan, "plan"))
        return stmt
