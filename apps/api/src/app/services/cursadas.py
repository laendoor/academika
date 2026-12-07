from db.models.cursada import Cursada
from db.query_builder import QueryBuilder

from app.schemas.cursadas import CursadaCreate, CursadaFilters, CursadaUpdate
from app.services.base import BaseService


class CursadaService(BaseService[Cursada, CursadaCreate, CursadaUpdate]):
    model = Cursada

    async def list_filtered(self, filters: CursadaFilters) -> tuple[int, list[Cursada]]:
        builder = QueryBuilder(Cursada)
        if filters.alumno_id is not None:
            builder.filter(Cursada.alumno_id == filters.alumno_id)
        if filters.materia_id is not None:
            builder.filter(Cursada.materia_id == filters.materia_id)
        if filters.anio is not None:
            builder.filter(Cursada.anio == filters.anio)
        if filters.cuatrimestre is not None:
            builder.filter(Cursada.cuatrimestre == filters.cuatrimestre)
        total = await self.session.scalar(builder.count_stmt())
        result = await self.session.execute(builder.paginated(filters.skip, filters.limit))
        return total or 0, list(result.scalars().all())
