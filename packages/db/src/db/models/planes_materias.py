import uuid

from sqlalchemy import ForeignKey, SmallInteger, String
from sqlalchemy.orm import Mapped, mapped_column
from sqlalchemy.types import Uuid

from db.base import Base


class PlanMateria(Base):
    """Materia dentro de un plan: el núcleo depende del plan (1305 es complementaria en TPI y básica en LI)."""

    __tablename__ = "planes_materias"

    plan_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(native_uuid=True), ForeignKey("planes_de_estudio.id"), primary_key=True
    )
    materia_id: Mapped[uuid.UUID] = mapped_column(Uuid(native_uuid=True), ForeignKey("materias.id"), primary_key=True)
    nucleo: Mapped[str | None] = mapped_column(String(50), ForeignKey("lkp_nucleo_carrera.key"), nullable=True)
    # Suggested cuatrimestre from the export; null for electives, talleres and Inglés.
    cuatrimestre: Mapped[int | None] = mapped_column(SmallInteger, nullable=True)


# The many-to-many relationships use the table directly.
planes_materias = PlanMateria.__table__
