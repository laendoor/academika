from __future__ import annotations

import uuid
from datetime import date
from typing import TYPE_CHECKING

from sqlalchemy import CheckConstraint, Date, ForeignKey, Index, String, UniqueConstraint, text
from sqlalchemy.orm import Mapped, mapped_column, relationship
from sqlalchemy.types import Uuid

from db.base import AuditMixin, Base, generate_uuid

if TYPE_CHECKING:
    from db.models.alumno import Alumno
    from db.models.carrera import Carrera
    from db.models.plan_de_estudio import PlanDeEstudio

ESTADOS_INSCRIPCION = ("aceptado", "rechazado", "pendiente")


class InscripcionCarrera(AuditMixin, Base):
    """Inscripción a una carrera, aceptada o no. Separada de alumno_carrera: un rechazado no es alumno."""

    __tablename__ = "inscripciones_carrera"
    __table_args__ = (
        UniqueConstraint("dni", "carrera_id", "fecha_inscripcion", name="uq_inscripcion_carrera_dni_fecha"),
        # A person can be rejected many times but accepted only once per carrera.
        Index(
            "uq_inscripcion_carrera_aceptada",
            "dni",
            "carrera_id",
            unique=True,
            postgresql_where=text("estado = 'aceptado'"),
        ),
        CheckConstraint(f"estado IN {ESTADOS_INSCRIPCION}", name="ck_inscripcion_carrera_estado"),
    )

    id: Mapped[uuid.UUID] = mapped_column(Uuid(native_uuid=True), primary_key=True, default=generate_uuid)
    dni: Mapped[str] = mapped_column(String(20))
    carrera_id: Mapped[uuid.UUID] = mapped_column(Uuid(native_uuid=True), ForeignKey("carreras.id"))
    plan_id: Mapped[uuid.UUID] = mapped_column(Uuid(native_uuid=True), ForeignKey("planes_de_estudio.id"))
    # Only when aceptado and the alumno exists: pre-2016 cohorts have no alumno behind them.
    alumno_id: Mapped[uuid.UUID | None] = mapped_column(Uuid(native_uuid=True), ForeignKey("alumnos.id"), nullable=True)
    fecha_inscripcion: Mapped[date] = mapped_column(Date)
    fecha_ingreso: Mapped[date | None] = mapped_column(Date, nullable=True)
    estado: Mapped[str] = mapped_column(String(20))

    alumno: Mapped[Alumno | None] = relationship("Alumno")
    carrera: Mapped[Carrera] = relationship("Carrera")
    plan: Mapped[PlanDeEstudio] = relationship("PlanDeEstudio")
