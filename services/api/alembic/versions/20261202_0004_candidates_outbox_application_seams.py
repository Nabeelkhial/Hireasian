"""candidates, outbox, application submission_channel + approval

Revision ID: 20261202_0004
Revises: 20261202_0003
Create Date: 2026-12-02
"""

from __future__ import annotations

from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = "20261202_0004"
down_revision: Union[str, None] = "20261202_0003"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "candidates",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("auth_sub", sa.String(length=128), nullable=False),
        sa.Column("email", sa.String(length=320), nullable=False),
        sa.Column("password_hash", sa.String(length=255), nullable=True),
        sa.Column("first", sa.String(length=128), nullable=False, server_default=""),
        sa.Column("last", sa.String(length=128), nullable=False, server_default=""),
        sa.Column("country", sa.String(length=128), nullable=False, server_default=""),
        sa.Column("phone", sa.String(length=64), nullable=False, server_default=""),
        sa.Column("profile", sa.JSON(), nullable=False),
        sa.Column("resume_text", sa.Text(), nullable=True),
        sa.Column("resume_facts", sa.JSON(), nullable=False),
        sa.Column("plan", sa.String(length=32), nullable=False, server_default=""),
        sa.Column("plus_active", sa.Boolean(), nullable=False, server_default=sa.text("false")),
        sa.Column("plus_trial", sa.Boolean(), nullable=False, server_default=sa.text("false")),
        sa.Column("applications_count_day", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("applications_day_key", sa.String(length=10), nullable=False, server_default=""),
        sa.Column("tailor_count_month", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("tailor_month_key", sa.String(length=7), nullable=False, server_default=""),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("auth_sub"),
        sa.UniqueConstraint("email"),
    )
    op.create_index("ix_candidates_auth_sub", "candidates", ["auth_sub"])
    op.create_index("ix_candidates_email", "candidates", ["email"])

    op.create_table(
        "outbox",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("event_type", sa.String(length=128), nullable=False),
        sa.Column("aggregate_type", sa.String(length=64), nullable=False),
        sa.Column("aggregate_id", sa.String(length=64), nullable=False),
        sa.Column("payload", sa.JSON(), nullable=False),
        sa.Column("status", sa.String(length=16), nullable=False),
        sa.Column("error", sa.Text(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.Column("published_at", sa.DateTime(timezone=True), nullable=True),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_outbox_event_type", "outbox", ["event_type"])
    op.create_index("ix_outbox_aggregate_id", "outbox", ["aggregate_id"])
    op.create_index("ix_outbox_status", "outbox", ["status"])

    op.add_column(
        "applications",
        sa.Column("submission_channel", sa.String(length=32), nullable=False, server_default="assisted"),
    )
    op.add_column("applications", sa.Column("approved_at", sa.DateTime(timezone=True), nullable=True))
    op.add_column(
        "applications",
        sa.Column("confirmed", sa.Boolean(), nullable=False, server_default=sa.text("false")),
    )


def downgrade() -> None:
    op.drop_column("applications", "confirmed")
    op.drop_column("applications", "approved_at")
    op.drop_column("applications", "submission_channel")
    op.drop_index("ix_outbox_status", table_name="outbox")
    op.drop_index("ix_outbox_aggregate_id", table_name="outbox")
    op.drop_index("ix_outbox_event_type", table_name="outbox")
    op.drop_table("outbox")
    op.drop_index("ix_candidates_email", table_name="candidates")
    op.drop_index("ix_candidates_auth_sub", table_name="candidates")
    op.drop_table("candidates")
