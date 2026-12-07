from typing import Literal

from pydantic import BaseModel


class ImportAcceptedResponse(BaseModel):
    status: Literal["processing"]
    count: int


class ImportedDataResponse(BaseModel):
    """Filas por tabla de lo que generó el import: las que hay (GET) o las que se borraron (DELETE)."""

    counts: dict[str, int]
