import uuid
from typing import Any

from db.models.alumno import Alumno
from db.models.inscripcion_carrera import InscripcionCarrera
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession


class InscripcionCarreraService:
    def __init__(self, session: AsyncSession) -> None:
        self.session = session

    async def de_carrera(self, carrera_id: uuid.UUID) -> list[Any]:
        """Every inscripción to a carrera, aceptada or not, with the alumno's name when there is one."""
        stmt = (
            select(
                InscripcionCarrera.estado,
                InscripcionCarrera.fecha_inscripcion,
                InscripcionCarrera.fecha_ingreso,
                Alumno.dni,
                Alumno.apellido,
                Alumno.nombre,
            )
            .outerjoin(Alumno, InscripcionCarrera.alumno_id == Alumno.id)
            .where(InscripcionCarrera.carrera_id == carrera_id)
        )
        return list((await self.session.execute(stmt)).all())
