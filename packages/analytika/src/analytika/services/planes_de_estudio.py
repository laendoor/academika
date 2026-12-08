import uuid

from db.models.carrera import Carrera
from db.models.materia import Materia
from db.models.planes_materias import planes_materias
from sqlalchemy import Row, select
from sqlalchemy.ext.asyncio import AsyncSession


class PlanDeEstudioService:
    def __init__(self, session: AsyncSession) -> None:
        self.session = session

    async def carrera(self, codigo: str) -> Carrera | None:
        return await self.session.scalar(select(Carrera).where(Carrera.codigo == codigo))

    async def materias(self, plan_ids: list[uuid.UUID]) -> dict[uuid.UUID, list[Row]]:
        """Materias por plan como filas `(id, area, nucleo)`: el núcleo es el del plan, no el de la materia."""
        stmt = (
            select(planes_materias.c.plan_id, Materia.id, Materia.area, planes_materias.c.nucleo)
            .join(planes_materias, planes_materias.c.materia_id == Materia.id)
            .where(planes_materias.c.plan_id.in_(plan_ids))
        )
        por_plan: dict[uuid.UUID, list[Row]] = {plan_id: [] for plan_id in plan_ids}
        for row in (await self.session.execute(stmt)).all():
            por_plan[row.plan_id].append(row)
        return por_plan
