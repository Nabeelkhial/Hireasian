"""company boards registry + job sighting columns

Revision ID: 20261202_0008
Revises: 20261202_0007
Create Date: 2026-12-02
"""

from __future__ import annotations

from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = "20261202_0008"
down_revision: Union[str, None] = "20261202_0007"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "company_boards",
        sa.Column("id", sa.Uuid(as_uuid=True), primary_key=True, nullable=False),
        sa.Column("company_name", sa.String(length=256), nullable=False),
        sa.Column("website", sa.String(length=1024), nullable=True),
        sa.Column("careers_page", sa.String(length=1024), nullable=True),
        sa.Column("provider", sa.String(length=64), nullable=False),
        sa.Column("board_identifier", sa.String(length=512), nullable=False),
        sa.Column("industry", sa.String(length=128), nullable=True),
        sa.Column("company_location", sa.String(length=256), nullable=True),
        sa.Column("countries_hiring", sa.JSON(), nullable=True),
        sa.Column(
            "verification_status",
            sa.String(length=32),
            nullable=False,
            server_default="unverified",
        ),
        sa.Column("is_active", sa.Boolean(), nullable=False, server_default=sa.text("true")),
        sa.Column("last_discovery_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("last_successful_sync_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("last_sync_attempt_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("last_sync_error", sa.Text(), nullable=True),
        sa.Column("consecutive_failures", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("metadata_json", sa.JSON(), nullable=False, server_default=sa.text("'{}'")),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.UniqueConstraint("provider", "board_identifier", name="uq_company_boards_provider_board"),
    )
    op.create_index("ix_company_boards_provider", "company_boards", ["provider"])

    op.add_column("jobs", sa.Column("company_board_id", sa.Uuid(as_uuid=True), nullable=True))
    op.add_column("jobs", sa.Column("source_url", sa.String(length=1024), nullable=True))
    op.add_column(
        "jobs",
        sa.Column("consecutive_misses", sa.Integer(), nullable=False, server_default="0"),
    )
    op.add_column("jobs", sa.Column("first_seen_at", sa.DateTime(timezone=True), nullable=True))
    op.add_column("jobs", sa.Column("last_seen_at", sa.DateTime(timezone=True), nullable=True))
    op.add_column("jobs", sa.Column("last_verified_at", sa.DateTime(timezone=True), nullable=True))
    op.create_foreign_key(
        "fk_jobs_company_board_id",
        "jobs",
        "company_boards",
        ["company_board_id"],
        ["id"],
        ondelete="SET NULL",
    )
    op.create_index("ix_jobs_company_board_id", "jobs", ["company_board_id"])


def downgrade() -> None:
    op.drop_index("ix_jobs_company_board_id", table_name="jobs")
    op.drop_constraint("fk_jobs_company_board_id", "jobs", type_="foreignkey")
    op.drop_column("jobs", "last_verified_at")
    op.drop_column("jobs", "last_seen_at")
    op.drop_column("jobs", "first_seen_at")
    op.drop_column("jobs", "consecutive_misses")
    op.drop_column("jobs", "source_url")
    op.drop_column("jobs", "company_board_id")
    op.drop_index("ix_company_boards_provider", table_name="company_boards")
    op.drop_table("company_boards")
