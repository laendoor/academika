import uuid

from sqlalchemy import Computed, ForeignKey, SmallInteger, String
from sqlalchemy.orm import Mapped, mapped_column
from sqlalchemy.types import Uuid

from db.base import Base


class PlanCuatrimestre(Base):
    """Cuatrimestre de un plan rotulado por su ciclo: el 4 es A1 en TPI 2015 y B3 en LI (#208)."""

    __tablename__ = "planes_cuatrimestres"

    plan_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(native_uuid=True), ForeignKey("planes_de_estudio.id", ondelete="CASCADE"), primary_key=True
    )
    numero: Mapped[int] = mapped_column(SmallInteger, primary_key=True)
    ciclo: Mapped[str] = mapped_column(String(50), ForeignKey("lkp_nucleo_carrera.key"))
    orden: Mapped[int] = mapped_column(SmallInteger)
    # The cast keeps the expression immutable, which Postgres requires for a generated column.
    label: Mapped[str] = mapped_column(String(8), Computed("upper(left(ciclo, 1)) || orden::text", persisted=True))
