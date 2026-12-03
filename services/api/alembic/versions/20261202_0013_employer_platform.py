"""Employer organizations, ATS, owned jobs

Revision ID: 20261202_0013
Revises: 20261202_0012
Create Date: 2026-12-02
"""

from __future__ import annotations

from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = "20261202_0013"
down_revision: Union[str, None] = "20261202_0012"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "employer_users",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("email", sa.String(length=320), nullable=False),
        sa.Column("password_hash", sa.String(length=255), nullable=True),
        sa.Column("first", sa.String(length=128), nullable=False),
        sa.Column("last", sa.String(length=128), nullable=False),
        sa.Column("is_active", sa.Boolean(), nullable=False, server_default="true"),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("email"),
    )
    op.create_index("ix_employer_users_email", "employer_users", ["email"])

    op.create_table(
        "organizations",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("name", sa.String(length=256), nullable=False),
        sa.Column("website", sa.String(length=512), nullable=True),
        sa.Column("domain", sa.String(length=256), nullable=True),
        sa.Column("industry", sa.String(length=128), nullable=True),
        sa.Column("company_size", sa.String(length=64), nullable=True),
        sa.Column("headquarters", sa.String(length=256), nullable=True),
        sa.Column("logo_url", sa.String(length=1024), nullable=True),
        sa.Column("description", sa.Text(), nullable=True),
        sa.Column("verification_status", sa.String(length=32), nullable=False, server_default="unverified"),
        sa.Column("verification_notes", sa.Text(), nullable=True),
        sa.Column("company_board_id", sa.Uuid(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.ForeignKeyConstraint(["company_board_id"], ["company_boards.id"], ondelete="SET NULL"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_organizations_domain", "organizations", ["domain"])
    op.create_index("ix_organizations_verification_status", "organizations", ["verification_status"])

    op.create_table(
        "organization_memberships",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("organization_id", sa.Uuid(), nullable=False),
        sa.Column("employer_user_id", sa.Uuid(), nullable=False),
        sa.Column("role", sa.String(length=32), nullable=False),
        sa.Column("is_active", sa.Boolean(), nullable=False, server_default="true"),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.ForeignKeyConstraint(["organization_id"], ["organizations.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["employer_user_id"], ["employer_users.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("organization_id", "employer_user_id", name="uq_org_member"),
    )
    op.create_index("ix_organization_memberships_organization_id", "organization_memberships", ["organization_id"])
    op.create_index("ix_organization_memberships_employer_user_id", "organization_memberships", ["employer_user_id"])

    op.create_table(
        "organization_invites",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("organization_id", sa.Uuid(), nullable=False),
        sa.Column("email", sa.String(length=320), nullable=False),
        sa.Column("role", sa.String(length=32), nullable=False),
        sa.Column("token", sa.String(length=64), nullable=False),
        sa.Column("invited_by_id", sa.Uuid(), nullable=True),
        sa.Column("accepted_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("revoked_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("expires_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.ForeignKeyConstraint(["organization_id"], ["organizations.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["invited_by_id"], ["employer_users.id"], ondelete="SET NULL"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("organization_id", "email", name="uq_org_invite_email"),
        sa.UniqueConstraint("token"),
    )
    op.create_index("ix_organization_invites_organization_id", "organization_invites", ["organization_id"])
    op.create_index("ix_organization_invites_email", "organization_invites", ["email"])
    op.create_index("ix_organization_invites_token", "organization_invites", ["token"])

    op.create_table(
        "organization_audit_logs",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("organization_id", sa.Uuid(), nullable=False),
        sa.Column("actor_user_id", sa.Uuid(), nullable=True),
        sa.Column("action", sa.String(length=128), nullable=False),
        sa.Column("entity_type", sa.String(length=64), nullable=True),
        sa.Column("entity_id", sa.String(length=64), nullable=True),
        sa.Column("details", sa.JSON(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.ForeignKeyConstraint(["organization_id"], ["organizations.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["actor_user_id"], ["employer_users.id"], ondelete="SET NULL"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_organization_audit_logs_organization_id", "organization_audit_logs", ["organization_id"])

    op.create_table(
        "hiring_agent_credentials",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("organization_id", sa.Uuid(), nullable=False),
        sa.Column("name", sa.String(length=128), nullable=False),
        sa.Column("api_key_hash", sa.String(length=128), nullable=False),
        sa.Column("permissions", sa.JSON(), nullable=False),
        sa.Column("requires_human_approval", sa.Boolean(), nullable=False, server_default="true"),
        sa.Column("is_active", sa.Boolean(), nullable=False, server_default="false"),
        sa.Column("rate_limit_per_hour", sa.Integer(), nullable=False, server_default="60"),
        sa.Column("revoked_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.ForeignKeyConstraint(["organization_id"], ["organizations.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_hiring_agent_credentials_organization_id", "hiring_agent_credentials", ["organization_id"])

    op.add_column("jobs", sa.Column("ownership", sa.String(length=32), nullable=False, server_default="sourced"))
    op.add_column("jobs", sa.Column("organization_id", sa.Uuid(), nullable=True))
    op.add_column("jobs", sa.Column("posting_status", sa.String(length=32), nullable=True))
    op.add_column("jobs", sa.Column("preferred_skills", sa.JSON(), nullable=True))
    op.add_column("jobs", sa.Column("application_method", sa.String(length=64), nullable=True))
    op.add_column("jobs", sa.Column("closing_date", sa.DateTime(timezone=True), nullable=True))
    op.create_foreign_key(
        "fk_jobs_organization_id", "jobs", "organizations", ["organization_id"], ["id"], ondelete="SET NULL"
    )
    op.create_index("ix_jobs_ownership", "jobs", ["ownership"])
    op.create_index("ix_jobs_organization_id", "jobs", ["organization_id"])
    op.create_index("ix_jobs_posting_status", "jobs", ["posting_status"])

    op.add_column(
        "candidates",
        sa.Column("discoverable_to_employers", sa.Boolean(), nullable=False, server_default="false"),
    )
    op.add_column(
        "candidates",
        sa.Column("share_resume_on_apply", sa.Boolean(), nullable=False, server_default="true"),
    )

    op.create_table(
        "ats_applications",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("organization_id", sa.Uuid(), nullable=False),
        sa.Column("job_id", sa.Uuid(), nullable=False),
        sa.Column("candidate_id", sa.Uuid(), nullable=False),
        sa.Column("application_id", sa.Uuid(), nullable=True),
        sa.Column("stage", sa.String(length=32), nullable=False, server_default="applied"),
        sa.Column("tags", sa.JSON(), nullable=False),
        sa.Column("notes", sa.JSON(), nullable=False),
        sa.Column("resume_unlocked", sa.Boolean(), nullable=False, server_default="false"),
        sa.Column("fit_snapshot", sa.JSON(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.ForeignKeyConstraint(["organization_id"], ["organizations.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["job_id"], ["jobs.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["candidate_id"], ["candidates.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["application_id"], ["applications.id"], ondelete="SET NULL"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("organization_id", "job_id", "candidate_id", name="uq_ats_org_job_cand"),
    )
    op.create_index("ix_ats_applications_organization_id", "ats_applications", ["organization_id"])
    op.create_index("ix_ats_applications_job_id", "ats_applications", ["job_id"])
    op.create_index("ix_ats_applications_candidate_id", "ats_applications", ["candidate_id"])
    op.create_index("ix_ats_applications_stage", "ats_applications", ["stage"])

    op.create_table(
        "ats_stage_history",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("ats_application_id", sa.Uuid(), nullable=False),
        sa.Column("from_stage", sa.String(length=32), nullable=True),
        sa.Column("to_stage", sa.String(length=32), nullable=False),
        sa.Column("actor_user_id", sa.Uuid(), nullable=True),
        sa.Column("note", sa.Text(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.ForeignKeyConstraint(["ats_application_id"], ["ats_applications.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["actor_user_id"], ["employer_users.id"], ondelete="SET NULL"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_ats_stage_history_ats_application_id", "ats_stage_history", ["ats_application_id"])

    op.create_table(
        "employer_messages",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("organization_id", sa.Uuid(), nullable=False),
        sa.Column("candidate_id", sa.Uuid(), nullable=False),
        sa.Column("ats_application_id", sa.Uuid(), nullable=True),
        sa.Column("sender_type", sa.String(length=32), nullable=False),
        sa.Column("sender_user_id", sa.Uuid(), nullable=True),
        sa.Column("subject", sa.String(length=256), nullable=True),
        sa.Column("body", sa.Text(), nullable=False),
        sa.Column("channel", sa.String(length=32), nullable=False, server_default="in_app"),
        sa.Column("delivery_status", sa.String(length=32), nullable=False, server_default="queued"),
        sa.Column("provider_message_id", sa.String(length=128), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.ForeignKeyConstraint(["organization_id"], ["organizations.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["candidate_id"], ["candidates.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["ats_application_id"], ["ats_applications.id"], ondelete="SET NULL"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_employer_messages_organization_id", "employer_messages", ["organization_id"])
    op.create_index("ix_employer_messages_candidate_id", "employer_messages", ["candidate_id"])

    op.create_table(
        "employer_analytics_events",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("organization_id", sa.Uuid(), nullable=False),
        sa.Column("job_id", sa.Uuid(), nullable=True),
        sa.Column("event_type", sa.String(length=64), nullable=False),
        sa.Column("properties", sa.JSON(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.ForeignKeyConstraint(["organization_id"], ["organizations.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["job_id"], ["jobs.id"], ondelete="SET NULL"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_employer_analytics_events_organization_id", "employer_analytics_events", ["organization_id"])
    op.create_index("ix_employer_analytics_events_job_id", "employer_analytics_events", ["job_id"])
    op.create_index("ix_employer_analytics_events_event_type", "employer_analytics_events", ["event_type"])
    op.create_index("ix_employer_analytics_events_created_at", "employer_analytics_events", ["created_at"])


def downgrade() -> None:
    op.drop_table("employer_analytics_events")
    op.drop_table("employer_messages")
    op.drop_table("ats_stage_history")
    op.drop_table("ats_applications")
    op.drop_column("candidates", "share_resume_on_apply")
    op.drop_column("candidates", "discoverable_to_employers")
    op.drop_constraint("fk_jobs_organization_id", "jobs", type_="foreignkey")
    op.drop_index("ix_jobs_posting_status", table_name="jobs")
    op.drop_index("ix_jobs_organization_id", table_name="jobs")
    op.drop_index("ix_jobs_ownership", table_name="jobs")
    op.drop_column("jobs", "closing_date")
    op.drop_column("jobs", "application_method")
    op.drop_column("jobs", "preferred_skills")
    op.drop_column("jobs", "posting_status")
    op.drop_column("jobs", "organization_id")
    op.drop_column("jobs", "ownership")
    op.drop_table("hiring_agent_credentials")
    op.drop_table("organization_audit_logs")
    op.drop_table("organization_invites")
    op.drop_table("organization_memberships")
    op.drop_table("organizations")
    op.drop_table("employer_users")
