from dataclasses import dataclass
from typing import Any, Self

from sqlalchemy import func, select, table, text
from sqlalchemy.ext.asyncio import AsyncSession

from app.observability.log_event import log_event
from app.session import SessionDep

# Every table the Guaraní import writes, children first. users, settings, lkp_* and log_events stay.
IMPORTED_TABLES = (
    "cursadas",
    "alumno_carrera",
    "alumnos",
    "correlativas",
    "planes_materias",
    "planes_de_estudio",
    "materias",
    "carreras",
)


@dataclass
class ResetOutcome:
    deleted: dict[str, int]
    uploader_email: str | None


def _details(outcome: ResetOutcome) -> dict[str, Any]:
    return {"deleted": outcome.deleted, "uploader_email": outcome.uploader_email}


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

    @log_event(action="reset_imported_data", details_extractor=_details)
    async def reset(self, uploader_email: str | None) -> ResetOutcome:
        deleted = await self.counts()
        # No CASCADE: if a table we keep ever references these, Postgres refuses instead of emptying it too.
        await self.session.execute(text(f"TRUNCATE {', '.join(IMPORTED_TABLES)}"))
        await self.session.commit()
        return ResetOutcome(deleted=deleted, uploader_email=uploader_email)
