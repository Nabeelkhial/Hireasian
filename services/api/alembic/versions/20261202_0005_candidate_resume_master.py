"""candidate master resume fields

Revision ID: 20261202_0005
Revises: 20261202_0004
Create Date: 2026-12-02
"""

from __future__ import annotations

from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = "20261202_0005"
down_revision: Union[str, None] = "20261202_0004"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column(
        "candidates",
        sa.Column("resume_status", sa.String(length=16), nullable=False, server_default="missing"),
    )
    op.add_column(
        "candidates",
        sa.Column("resume_source", sa.String(length=16), nullable=False, server_default=""),
    )
    op.add_column(
        "candidates",
        sa.Column("resume_template_id", sa.String(length=32), nullable=False, server_default=""),
    )
    op.add_column(
        "candidates",
        sa.Column("resume_document", sa.JSON(), nullable=False, server_default=sa.text("'{}'")),
    )
    op.add_column("candidates", sa.Column("resume_file_path", sa.String(length=1024), nullable=True))
    op.add_column("candidates", sa.Column("resume_file_name", sa.String(length=512), nullable=True))
    op.add_column("candidates", sa.Column("resume_ready_at", sa.DateTime(timezone=True), nullable=True))


def downgrade() -> None:
    op.drop_column("candidates", "resume_ready_at")
    op.drop_column("candidates", "resume_file_name")
    op.drop_column("candidates", "resume_file_path")
    op.drop_column("candidates", "resume_document")
    op.drop_column("candidates", "resume_template_id")
    op.drop_column("candidates", "resume_source")
    op.drop_column("candidates", "resume_status")
