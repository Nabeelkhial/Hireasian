"""Phase 21 — autonomous apply consent, attempts, application columns

Revision ID: 20261202_0022
Revises: 20261202_0021
Create Date: 2026-12-02

Additive only. Does not drop or rewrite existing applications.
"""

from __future__ import annotations

from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = "20261202_0022"
down_revision: Union[str, None] = "20261202_0021"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "autonomous_apply_consents",
        sa.Column("id", sa.Uuid(as_uuid=True), primary_key=True),
        sa.Column(
            "candidate_id",
            sa.Uuid(as_uuid=True),
            sa.ForeignKey("candidates.id", ondelete="CASCADE"),
            nullable=False,
            index=True,
        ),
        sa.Column("consent_version", sa.String(length=32), nullable=False),
        sa.Column("terms_version", sa.String(length=32), nullable=False),
        sa.Column("granted_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("revoked_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("channels", sa.JSON(), nullable=False),
        sa.Column("resume_and_profile_usage", sa.Boolean(), nullable=False, server_default=sa.true()),
        sa.Column("permitted_job_categories", sa.JSON(), nullable=False),
        sa.Column("permitted_locations", sa.JSON(), nullable=False),
        sa.Column("salary_preferences", sa.JSON(), nullable=False),
        sa.Column("work_authorization_instructions", sa.Text(), nullable=False, server_default=""),
        sa.Column("daily_limit", sa.Integer(), nullable=False, server_default="5"),
        sa.Column("monthly_limit", sa.Integer(), nullable=False, server_default="40"),
        sa.Column("answer_generation_authorized", sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.Column("browser_automation_authorized", sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.Column("audit", sa.JSON(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
    )

    op.create_table(
        "application_campaigns",
        sa.Column("id", sa.Uuid(as_uuid=True), primary_key=True),
        sa.Column(
            "candidate_id",
            sa.Uuid(as_uuid=True),
            sa.ForeignKey("candidates.id", ondelete="CASCADE"),
            nullable=False,
            index=True,
        ),
        sa.Column("name", sa.String(length=128), nullable=False),
        sa.Column("status", sa.String(length=32), nullable=False, server_default="active"),
        sa.Column("filters", sa.JSON(), nullable=False),
        sa.Column("daily_limit", sa.Integer(), nullable=False, server_default="5"),
        sa.Column("monthly_limit", sa.Integer(), nullable=False, server_default="40"),
        sa.Column("paused_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
    )

    op.create_table(
        "application_attempts",
        sa.Column("id", sa.Uuid(as_uuid=True), primary_key=True),
        sa.Column(
            "application_id",
            sa.Uuid(as_uuid=True),
            sa.ForeignKey("applications.id", ondelete="CASCADE"),
            nullable=False,
            index=True,
        ),
        sa.Column("attempt_no", sa.Integer(), nullable=False),
        sa.Column("adapter_id", sa.String(length=64), nullable=False),
        sa.Column("status", sa.String(length=32), nullable=False),
        sa.Column("idempotency_key", sa.String(length=128), nullable=False, unique=True),
        sa.Column("request_meta", sa.JSON(), nullable=False),
        sa.Column("response_meta", sa.JSON(), nullable=False),
        sa.Column("error_class", sa.String(length=64), nullable=True),
        sa.Column("error_detail", sa.Text(), nullable=True),
        sa.Column("provider_reference", sa.String(length=256), nullable=True),
        sa.Column("started_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column("finished_at", sa.DateTime(timezone=True), nullable=True),
    )

    op.add_column(
        "applications",
        sa.Column("application_mode", sa.String(length=32), nullable=False, server_default="assisted"),
    )
    op.add_column("applications", sa.Column("consent_id", sa.Uuid(as_uuid=True), nullable=True))
    op.add_column("applications", sa.Column("policy_result", sa.JSON(), nullable=False, server_default=sa.text("'{}'")))
    op.add_column("applications", sa.Column("snapshot", sa.JSON(), nullable=False, server_default=sa.text("'{}'")))
    op.add_column("applications", sa.Column("execution", sa.JSON(), nullable=False, server_default=sa.text("'{}'")))
    op.add_column(
        "applications",
        sa.Column("adapter_id", sa.String(length=64), nullable=True),
    )
    op.add_column(
        "applications",
        sa.Column("provider_reference", sa.String(length=256), nullable=True),
    )
    op.add_column(
        "applications",
        sa.Column("intent_source", sa.String(length=32), nullable=False, server_default="manual"),
    )
    op.add_column(
        "candidates",
        sa.Column(
            "application_mode",
            sa.String(length=32),
            nullable=False,
            server_default="assisted",
        ),
    )
    op.add_column(
        "candidates",
        sa.Column("autonomous_apply_paused", sa.Boolean(), nullable=False, server_default=sa.false()),
    )


def downgrade() -> None:
    op.drop_column("candidates", "autonomous_apply_paused")
    op.drop_column("candidates", "application_mode")
    for col in (
        "intent_source",
        "provider_reference",
        "adapter_id",
        "execution",
        "snapshot",
        "policy_result",
        "consent_id",
        "application_mode",
    ):
        op.drop_column("applications", col)
    op.drop_table("application_attempts")
    op.drop_table("application_campaigns")
    op.drop_table("autonomous_apply_consents")
