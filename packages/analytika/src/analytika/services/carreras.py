from db.models.carrera import Carrera
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession


class CarreraService:
    def __init__(self, session: AsyncSession) -> None:
        self.session = session

    async def find_by_codigo(self, codigo: str) -> Carrera | None:
        return await self.session.scalar(select(Carrera).where(Carrera.codigo == codigo))
