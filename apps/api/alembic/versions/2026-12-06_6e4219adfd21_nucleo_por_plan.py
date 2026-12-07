"""Mueve el núcleo de materias a planes_materias: depende del plan (#186).

Revision ID: 6e4219adfd21
Revises: f754707ed22b
Create Date: 2026-12-06 10:00:00.000000

"""

from collections.abc import Sequence

import sqlalchemy as sa

from alembic import op

# revision identifiers, used by Alembic.
revision: str = "6e4219adfd21"
down_revision: str | Sequence[str] | None = "f754707ed22b"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.add_column("planes_materias", sa.Column("nucleo", sa.String(length=50), nullable=True))
    op.create_foreign_key(None, "planes_materias", "lkp_nucleo_carrera", ["nucleo"], ["key"])
    op.execute(
        "UPDATE planes_materias pm SET nucleo = m.nucleo FROM materias m"
        " WHERE m.id = pm.materia_id AND m.nucleo IS NOT NULL"
    )
    op.drop_column("materias", "nucleo")


def downgrade() -> None:
    op.add_column("materias", sa.Column("nucleo", sa.String(length=50), nullable=True))
    op.create_foreign_key(None, "materias", "lkp_nucleo_carrera", ["nucleo"], ["key"])
    # Lossy: a materia with different núcleos per plan keeps one of them.
    op.execute(
        "UPDATE materias m SET nucleo = pm.nucleo FROM planes_materias pm"
        " WHERE pm.materia_id = m.id AND pm.nucleo IS NOT NULL"
    )
    op.drop_column("planes_materias", "nucleo")
