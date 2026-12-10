"""Cuatrimestre sugerido por plan-materia y cuatrimestres del plan rotulados por ciclo (#208).

Revision ID: c51cafc5b599
Revises: 6e4219adfd21
Create Date: 2026-12-10 15:12:01.185202

"""

from collections.abc import Sequence

import sqlalchemy as sa

from alembic import op

# revision identifiers, used by Alembic.
revision: str = "c51cafc5b599"
down_revision: str | Sequence[str] | None = "6e4219adfd21"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    """Upgrade schema."""
    op.create_table(
        "planes_cuatrimestres",
        sa.Column("plan_id", sa.Uuid(), nullable=False),
        sa.Column("numero", sa.SmallInteger(), nullable=False),
        sa.Column("ciclo", sa.String(length=50), nullable=False),
        sa.Column("orden", sa.SmallInteger(), nullable=False),
        sa.Column(
            "label",
            sa.String(length=8),
            sa.Computed("upper(left(ciclo, 1)) || orden::text", persisted=True),
            nullable=False,
        ),
        sa.ForeignKeyConstraint(
            ["ciclo"],
            ["lkp_nucleo_carrera.key"],
        ),
        sa.ForeignKeyConstraint(["plan_id"], ["planes_de_estudio.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("plan_id", "numero"),
    )
    op.add_column("planes_materias", sa.Column("cuatrimestre", sa.SmallInteger(), nullable=True))


def downgrade() -> None:
    """Downgrade schema."""
    op.drop_column("planes_materias", "cuatrimestre")
    op.drop_table("planes_cuatrimestres")
