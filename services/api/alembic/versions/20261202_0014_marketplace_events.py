"""Marketplace events + verification applications

Revision ID: 20261202_0014
Revises: 20261202_0013
Create Date: 2026-12-02
"""

from __future__ import annotations

from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = "20261202_0014"
down_revision: Union[str, None] = "20261202_0013"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "marketplace_events",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("event_name", sa.String(length=64), nullable=False),
        sa.Column("event_version", sa.String(length=32), nullable=False, server_default="marketplace-1.0"),
        sa.Column("occurred_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.Column("actor_type", sa.String(length=32), nullable=False, server_default=""),
        sa.Column("actor_id", sa.String(length=64), nullable=True),
        sa.Column("organization_id", sa.Uuid(), nullable=True),
        sa.Column("job_id", sa.Uuid(), nullable=True),
        sa.Column("candidate_id", sa.Uuid(), nullable=True),
        sa.Column("source", sa.String(length=64), nullable=False, server_default="api"),
        sa.Column("properties", sa.JSON(), nullable=False),
        sa.Column("idempotency_key", sa.String(length=128), nullable=False),
        sa.ForeignKeyConstraint(["organization_id"], ["organizations.id"], ondelete="SET NULL"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("idempotency_key", name="uq_marketplace_events_idempotency"),
    )
    op.create_index("ix_marketplace_events_event_name", "marketplace_events", ["event_name"])
    op.create_index("ix_marketplace_events_occurred_at", "marketplace_events", ["occurred_at"])
    op.create_index("ix_marketplace_events_actor_id", "marketplace_events", ["actor_id"])
    op.create_index("ix_marketplace_events_organization_id", "marketplace_events", ["organization_id"])
    op.create_index("ix_marketplace_events_job_id", "marketplace_events", ["job_id"])
    op.create_index("ix_marketplace_events_candidate_id", "marketplace_events", ["candidate_id"])

    op.create_table(
        "organization_verification_applications",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("organization_id", sa.Uuid(), nullable=False),
        sa.Column("submitted_by_id", sa.Uuid(), nullable=True),
        sa.Column("status", sa.String(length=32), nullable=False, server_default="pending"),
        sa.Column("legal_name", sa.String(length=256), nullable=False, server_default=""),
        sa.Column("website", sa.String(length=512), nullable=True),
        sa.Column("claimed_domain", sa.String(length=256), nullable=True),
        sa.Column("business_email", sa.String(length=320), nullable=True),
        sa.Column("business_email_domain_match", sa.Boolean(), nullable=False, server_default="false"),
        sa.Column("headquarters", sa.String(length=256), nullable=True),
        sa.Column("company_size", sa.String(length=64), nullable=True),
        sa.Column("industry", sa.String(length=128), nullable=True),
        sa.Column("notes", sa.Text(), nullable=True),
        sa.Column("reviewer_notes", sa.Text(), nullable=True),
        sa.Column("reviewed_by", sa.String(length=128), nullable=True),
        sa.Column("reviewed_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.ForeignKeyConstraint(["organization_id"], ["organizations.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["submitted_by_id"], ["employer_users.id"], ondelete="SET NULL"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(
        "ix_organization_verification_applications_organization_id",
        "organization_verification_applications",
        ["organization_id"],
    )
    op.create_index(
        "ix_organization_verification_applications_status",
        "organization_verification_applications",
        ["status"],
    )

    op.add_column(
        "organizations",
        sa.Column("verification_requested_at", sa.DateTime(timezone=True), nullable=True),
    )
    op.add_column(
        "organizations",
        sa.Column("verification_decided_at", sa.DateTime(timezone=True), nullable=True),
    )


def downgrade() -> None:
    op.drop_column("organizations", "verification_decided_at")
    op.drop_column("organizations", "verification_requested_at")
    op.drop_index(
        "ix_organization_verification_applications_status",
        table_name="organization_verification_applications",
    )
    op.drop_index(
        "ix_organization_verification_applications_organization_id",
        table_name="organization_verification_applications",
    )
    op.drop_table("organization_verification_applications")
    op.drop_index("ix_marketplace_events_candidate_id", table_name="marketplace_events")
    op.drop_index("ix_marketplace_events_job_id", table_name="marketplace_events")
    op.drop_index("ix_marketplace_events_organization_id", table_name="marketplace_events")
    op.drop_index("ix_marketplace_events_actor_id", table_name="marketplace_events")
    op.drop_index("ix_marketplace_events_occurred_at", table_name="marketplace_events")
    op.drop_index("ix_marketplace_events_event_name", table_name="marketplace_events")
    op.drop_table("marketplace_events")
