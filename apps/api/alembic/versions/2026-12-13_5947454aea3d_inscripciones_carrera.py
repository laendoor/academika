"""Inscripciones a carrera, aceptadas o no, separadas de alumno_carrera (#225).

Revision ID: 5947454aea3d
Revises: c51cafc5b599
Create Date: 2026-12-13 14:21:03.738960

"""

from collections.abc import Sequence

import sqlalchemy as sa

from alembic import op

# revision identifiers, used by Alembic.
revision: str = "5947454aea3d"
down_revision: str | Sequence[str] | None = "c51cafc5b599"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    """Upgrade schema."""
    op.create_table(
        "inscripciones_carrera",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("dni", sa.String(length=20), nullable=False),
        sa.Column("carrera_id", sa.Uuid(), nullable=False),
        sa.Column("plan_id", sa.Uuid(), nullable=False),
        sa.Column("alumno_id", sa.Uuid(), nullable=True),
        sa.Column("fecha_inscripcion", sa.Date(), nullable=False),
        sa.Column("fecha_ingreso", sa.Date(), nullable=True),
        sa.Column("estado", sa.String(length=20), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.CheckConstraint("estado IN ('aceptado', 'rechazado', 'pendiente')", name="ck_inscripcion_carrera_estado"),
        sa.ForeignKeyConstraint(
            ["alumno_id"],
            ["alumnos.id"],
        ),
        sa.ForeignKeyConstraint(
            ["carrera_id"],
            ["carreras.id"],
        ),
        sa.ForeignKeyConstraint(
            ["plan_id"],
            ["planes_de_estudio.id"],
        ),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("dni", "carrera_id", "fecha_inscripcion", name="uq_inscripcion_carrera_dni_fecha"),
    )
    op.create_index(
        "uq_inscripcion_carrera_aceptada",
        "inscripciones_carrera",
        ["dni", "carrera_id"],
        unique=True,
        postgresql_where=sa.text("estado = 'aceptado'"),
    )


def downgrade() -> None:
    """Downgrade schema."""
    op.drop_index(
        "uq_inscripcion_carrera_aceptada",
        table_name="inscripciones_carrera",
        postgresql_where=sa.text("estado = 'aceptado'"),
    )
    op.drop_table("inscripciones_carrera")
