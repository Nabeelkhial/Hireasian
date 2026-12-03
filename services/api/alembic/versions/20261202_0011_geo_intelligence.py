"""location confidence + provenance for geographic intelligence

Revision ID: 20261202_0011
Revises: 20261202_0010
Create Date: 2026-12-02
"""

from __future__ import annotations

from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = "20261202_0011"
down_revision: Union[str, None] = "20261202_0010"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column("jobs", sa.Column("location_confidence", sa.Integer(), nullable=True))
    op.add_column("jobs", sa.Column("location_provenance", sa.String(length=256), nullable=True))


def downgrade() -> None:
    op.drop_column("jobs", "location_provenance")
    op.drop_column("jobs", "location_confidence")
