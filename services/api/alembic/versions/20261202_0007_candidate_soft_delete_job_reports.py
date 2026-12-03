"""candidate soft-delete + job reports

Revision ID: 20261202_0007
Revises: 20261202_0006
Create Date: 2026-12-02
"""

from __future__ import annotations

from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = "20261202_0007"
down_revision: Union[str, None] = "20261202_0006"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column("candidates", sa.Column("deleted_at", sa.DateTime(timezone=True), nullable=True))
    op.add_column(
        "candidates",
        sa.Column("deletion_purge_at", sa.DateTime(timezone=True), nullable=True),
    )
    op.create_table(
        "job_reports",
        sa.Column("id", sa.Uuid(), primary_key=True),
        sa.Column("job_id", sa.Uuid(), sa.ForeignKey("jobs.id"), nullable=False),
        sa.Column("reporter_key", sa.String(128), nullable=False),
        sa.Column("reason", sa.String(64), nullable=False),
        sa.Column("detail", sa.Text(), nullable=False, server_default=""),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.func.now(),
            nullable=False,
        ),
    )
    op.create_index("ix_job_reports_job_id", "job_reports", ["job_id"])
    op.create_index("ix_job_reports_reporter_key", "job_reports", ["reporter_key"])


def downgrade() -> None:
    op.drop_index("ix_job_reports_reporter_key", table_name="job_reports")
    op.drop_index("ix_job_reports_job_id", table_name="job_reports")
    op.drop_table("job_reports")
    op.drop_column("candidates", "deletion_purge_at")
    op.drop_column("candidates", "deleted_at")
