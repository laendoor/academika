from typing import Self
from uuid import UUID

from db.models.log_event import LogEvent
from sqlalchemy import func, select, table, text
from sqlalchemy.ext.asyncio import AsyncSession

from app.observability.log_event import broadcast_log_event
from app.session import SessionDep

# Every table the Guaraní import writes, children first. users, settings, lkp_* and log_events stay.
IMPORTED_TABLES = (
    "cursadas",
    "inscripciones_carrera",
    "alumno_carrera",
    "alumnos",
    "correlativas",
    "planes_materias",
    "planes_cuatrimestres",
    "planes_de_estudio",
    "materias",
    "carreras",
)


class ImportedDataService:
    """Borra lo que trae el import de Guaraní, para volver a cargar sobre una base limpia (solo admin)."""

    def __init__(self, session: AsyncSession) -> None:
        self.session = session

    @classmethod
    def dep(cls, session: SessionDep) -> Self:
        return cls(session)

    async def counts(self) -> dict[str, int]:
        return {
            name: await self.session.scalar(select(func.count()).select_from(table(name))) or 0
            for name in IMPORTED_TABLES
        }

    async def reset(self, user_id: UUID, uploader_email: str | None) -> dict[str, int]:
        # Exception to §Services: one TRUNCATE over every imported table is what makes the wipe atomic.
        deleted = await self.counts()
        # Same transaction as the TRUNCATE: if the log row cannot be written, nothing is deleted.
        event = LogEvent(
            user_id=user_id,
            action="reset_imported_data",
            status="ok",
            details={"deleted": deleted, "uploader_email": uploader_email},
        )
        self.session.add(event)
        # No CASCADE: if a table we keep ever references these, Postgres refuses instead of emptying it too.
        await self.session.execute(text(f"TRUNCATE {', '.join(IMPORTED_TABLES)}"))
        await self.session.commit()
        await self.session.refresh(event)
        await broadcast_log_event(event)
        return deleted
