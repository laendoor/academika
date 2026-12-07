import uuid
from datetime import datetime

from pydantic import BaseModel


class ImportGuaraniDetails(BaseModel):
    """Details de un `log_events` con `action=import_guarani`.

    Tipado de la app — la DB guarda un dict genérico en JSONB.
    `sheet_type=None` cuando el detector no reconocía el archivo (file-level error).
    """

    sheet_type: str | None
    files: list[str]
    processed: int = 0
    skipped: int = 0
    error: str | None = None
    file_hash: str | None = None
    preview: list[str] | None = None
    preview_truncated: bool = False
    uploader_email: str | None = None
    skipped_sample: list[str] | None = None


class ResetImportedDataDetails(BaseModel):
    """Details de un `log_events` con `action=reset_imported_data`: filas borradas por tabla."""

    deleted: dict[str, int]
    uploader_email: str | None = None


class SourceResponse(BaseModel):
    """Una importación, o un borrado de lo importado, listado en el historial de sources."""

    id: uuid.UUID
    created_at: datetime
    action: str
    status: str
    details: ImportGuaraniDetails | ResetImportedDataDetails

    model_config = {"from_attributes": True}
