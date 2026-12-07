import uuid

from db.models.materia import Materia
from db.models.planes_materias import planes_materias
from sqlalchemy import Row, select
from sqlalchemy.ext.asyncio import AsyncSession


class PlanDeEstudioService:
    def __init__(self, session: AsyncSession) -> None:
        self.session = session

    async def materias(self, plan_id: uuid.UUID) -> list[Row]:
        """Materias del plan como filas `(id, area, nucleo)`: el núcleo es el del plan, no el de la materia."""
        stmt = (
            select(Materia.id, Materia.area, planes_materias.c.nucleo)
            .join(planes_materias, planes_materias.c.materia_id == Materia.id)
            .where(planes_materias.c.plan_id == plan_id)
        )
        return list((await self.session.execute(stmt)).all())
