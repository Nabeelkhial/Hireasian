"""ingestion scheduler fields on company_boards

Revision ID: 20261202_0010
Revises: 20261202_0009
Create Date: 2026-12-02
"""

from __future__ import annotations

from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = "20261202_0010"
down_revision: Union[str, None] = "20261202_0009"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column("company_boards", sa.Column("discovery_source", sa.String(length=64), nullable=True))
    op.add_column(
        "company_boards",
        sa.Column("sync_interval_seconds", sa.Integer(), nullable=False, server_default="3600"),
    )
    op.add_column("company_boards", sa.Column("next_sync_at", sa.DateTime(timezone=True), nullable=True))
    op.add_column("company_boards", sa.Column("sync_locked_at", sa.DateTime(timezone=True), nullable=True))
    op.add_column("company_boards", sa.Column("sync_lock_token", sa.String(length=64), nullable=True))
    op.add_column(
        "company_boards",
        sa.Column("timeout_seconds", sa.Integer(), nullable=False, server_default="60"),
    )
    op.add_column("company_boards", sa.Column("reliability_score", sa.Integer(), nullable=True))
    op.add_column("company_boards", sa.Column("last_jobs_fetched", sa.Integer(), nullable=True))
    op.create_index("ix_company_boards_next_sync_at", "company_boards", ["next_sync_at"])


def downgrade() -> None:
    op.drop_index("ix_company_boards_next_sync_at", table_name="company_boards")
    op.drop_column("company_boards", "last_jobs_fetched")
    op.drop_column("company_boards", "reliability_score")
    op.drop_column("company_boards", "timeout_seconds")
    op.drop_column("company_boards", "sync_lock_token")
    op.drop_column("company_boards", "sync_locked_at")
    op.drop_column("company_boards", "next_sync_at")
    op.drop_column("company_boards", "sync_interval_seconds")
    op.drop_column("company_boards", "discovery_source")
