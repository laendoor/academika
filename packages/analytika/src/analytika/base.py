from abc import ABC, abstractmethod
from dataclasses import dataclass
from typing import Any, Literal

from sqlalchemy.ext.asyncio import AsyncSession

type MetricaResult = dict[str, Any] | list[dict[str, Any]]

type ParamType = Literal["text", "year", "enum"]
# Logical origin of a param's values; each client maps it to its own lookup (the web, to its filter hooks).
type ParamSource = Literal["alumnos", "carreras", "estado_academico", "planes"]


# How many alumnos or carreras one result compares at most.
MAX_COMPARADOS = 5


@dataclass(frozen=True)
class Param:
    """Metadata de un parámetro de métrica: alcanza para armar su input en un cliente."""

    name: str
    type: ParamType = "text"
    required: bool = False
    options: tuple[str, ...] = ()
    multiple: bool = False
    # Most values a `multiple` param takes: past five, a comparison stops reading as one.
    max_values: int | None = None
    source: ParamSource | None = None


class MetricaBase(ABC):
    """Contrato mínimo de una métrica: key, name, metadata de params + ejecución parametrizada."""

    key: str
    name: str
    description: str
    params: tuple[Param, ...]

    @abstractmethod
    async def run(self, session: AsyncSession, params: dict[str, Any]) -> MetricaResult:
        """Ejecuta la métrica contra la DB y devuelve una fila o una tabla de filas."""
