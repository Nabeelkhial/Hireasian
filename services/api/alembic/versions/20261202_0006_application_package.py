"""application answers + package JSON

Revision ID: 20261202_0006
Revises: 20261202_0005
Create Date: 2026-12-02
"""

from __future__ import annotations

from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = "20261202_0006"
down_revision: Union[str, None] = "20261202_0005"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column(
        "applications",
        sa.Column("answers", sa.JSON(), nullable=False, server_default=sa.text("'{}'")),
    )
    op.add_column(
        "applications",
        sa.Column("package", sa.JSON(), nullable=False, server_default=sa.text("'{}'")),
    )


def downgrade() -> None:
    op.drop_column("applications", "package")
    op.drop_column("applications", "answers")
