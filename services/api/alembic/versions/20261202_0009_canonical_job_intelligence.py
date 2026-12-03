"""canonical job intelligence, job_sources, ingestion metrics

Revision ID: 20261202_0009
Revises: 20261202_0008
Create Date: 2026-12-02
"""

from __future__ import annotations

from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = "20261202_0009"
down_revision: Union[str, None] = "20261202_0008"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # --- jobs: enrichment / lifecycle / intelligence columns ---
    op.add_column("jobs", sa.Column("normalized_title", sa.String(length=512), nullable=True))
    op.add_column("jobs", sa.Column("company_domain", sa.String(length=256), nullable=True))
    op.add_column("jobs", sa.Column("company_logo", sa.String(length=1024), nullable=True))
    op.add_column("jobs", sa.Column("company_description", sa.Text(), nullable=True))
    op.add_column("jobs", sa.Column("company_industry", sa.String(length=128), nullable=True))
    op.add_column("jobs", sa.Column("company_size", sa.String(length=64), nullable=True))
    op.add_column("jobs", sa.Column("country", sa.String(length=128), nullable=True))
    op.add_column("jobs", sa.Column("country_code", sa.String(length=8), nullable=True))
    op.add_column("jobs", sa.Column("city", sa.String(length=128), nullable=True))
    op.add_column("jobs", sa.Column("region", sa.String(length=128), nullable=True))
    op.add_column("jobs", sa.Column("address", sa.String(length=512), nullable=True))
    op.add_column("jobs", sa.Column("latitude", sa.Float(), nullable=True))
    op.add_column("jobs", sa.Column("longitude", sa.Float(), nullable=True))
    op.add_column("jobs", sa.Column("workplace_type", sa.String(length=32), nullable=True))
    op.add_column("jobs", sa.Column("remote_scope", sa.String(length=64), nullable=True))
    op.add_column("jobs", sa.Column("eligible_countries", sa.JSON(), nullable=True))
    op.add_column("jobs", sa.Column("canonical_url", sa.String(length=1024), nullable=True))
    op.add_column("jobs", sa.Column("description_html", sa.Text(), nullable=True))
    op.add_column("jobs", sa.Column("employment_type", sa.String(length=64), nullable=True))
    op.add_column("jobs", sa.Column("experience_level", sa.String(length=64), nullable=True))
    op.add_column("jobs", sa.Column("department", sa.String(length=128), nullable=True))
    op.add_column("jobs", sa.Column("category", sa.String(length=128), nullable=True))
    op.add_column("jobs", sa.Column("seniority", sa.String(length=64), nullable=True))
    op.add_column("jobs", sa.Column("skills", sa.JSON(), nullable=True))
    op.add_column("jobs", sa.Column("responsibilities", sa.JSON(), nullable=True))
    op.add_column("jobs", sa.Column("qualifications", sa.JSON(), nullable=True))
    op.add_column("jobs", sa.Column("salary_min", sa.Float(), nullable=True))
    op.add_column("jobs", sa.Column("salary_max", sa.Float(), nullable=True))
    op.add_column("jobs", sa.Column("salary_currency", sa.String(length=8), nullable=True))
    op.add_column("jobs", sa.Column("salary_period", sa.String(length=16), nullable=True))
    op.add_column("jobs", sa.Column("compensation_type", sa.String(length=32), nullable=True))
    op.add_column("jobs", sa.Column("equity_available", sa.Boolean(), nullable=True))
    op.add_column("jobs", sa.Column("benefits", sa.JSON(), nullable=True))
    op.add_column(
        "jobs",
        sa.Column("status", sa.String(length=32), nullable=False, server_default="active"),
    )
    op.add_column("jobs", sa.Column("quarantine_reason", sa.Text(), nullable=True))
    op.add_column("jobs", sa.Column("description_hash", sa.String(length=64), nullable=True))
    op.add_column("jobs", sa.Column("fingerprint", sa.String(length=64), nullable=True))
    op.add_column("jobs", sa.Column("deduplication_group_id", sa.Uuid(as_uuid=True), nullable=True))
    op.add_column("jobs", sa.Column("data_quality_score", sa.Integer(), nullable=True))
    op.add_column("jobs", sa.Column("source_confidence", sa.Integer(), nullable=True))
    op.add_column("jobs", sa.Column("extraction_version", sa.String(length=32), nullable=True))
    op.add_column("jobs", sa.Column("published_at", sa.DateTime(timezone=True), nullable=True))
    op.add_column("jobs", sa.Column("expires_at", sa.DateTime(timezone=True), nullable=True))
    op.add_column("jobs", sa.Column("closed_at", sa.DateTime(timezone=True), nullable=True))

    op.create_index("ix_jobs_normalized_title", "jobs", ["normalized_title"])
    op.create_index("ix_jobs_company_name", "jobs", ["company_name"])
    op.create_index("ix_jobs_country_code", "jobs", ["country_code"])
    op.create_index("ix_jobs_workplace_type", "jobs", ["workplace_type"])
    op.create_index("ix_jobs_canonical_url", "jobs", ["canonical_url"])
    op.create_index("ix_jobs_employment_type", "jobs", ["employment_type"])
    op.create_index("ix_jobs_seniority", "jobs", ["seniority"])
    op.create_index("ix_jobs_status", "jobs", ["status"])
    op.create_index("ix_jobs_description_hash", "jobs", ["description_hash"])
    op.create_index("ix_jobs_fingerprint", "jobs", ["fingerprint"])
    op.create_index("ix_jobs_deduplication_group_id", "jobs", ["deduplication_group_id"])

    op.create_table(
        "job_sources",
        sa.Column("id", sa.Uuid(as_uuid=True), primary_key=True, nullable=False),
        sa.Column("job_id", sa.Uuid(as_uuid=True), nullable=False),
        sa.Column("source", sa.String(length=64), nullable=False),
        sa.Column("source_job_id", sa.String(length=128), nullable=False),
        sa.Column("company_board_id", sa.Uuid(as_uuid=True), nullable=True),
        sa.Column("source_url", sa.String(length=1024), nullable=True),
        sa.Column("apply_url", sa.String(length=1024), nullable=True),
        sa.Column("canonical_url", sa.String(length=1024), nullable=True),
        sa.Column("is_active_on_source", sa.Boolean(), nullable=False, server_default=sa.text("true")),
        sa.Column("consecutive_misses", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("content_hash", sa.String(length=64), nullable=True),
        sa.Column("metadata_json", sa.JSON(), nullable=False, server_default=sa.text("'{}'")),
        sa.Column("first_seen_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.Column("last_seen_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.Column("last_verified_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.ForeignKeyConstraint(["job_id"], ["jobs.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["company_board_id"], ["company_boards.id"], ondelete="SET NULL"),
        sa.UniqueConstraint("source", "source_job_id", name="uq_job_sources_source_job_id"),
    )
    op.create_index("ix_job_sources_job_id", "job_sources", ["job_id"])
    op.create_index("ix_job_sources_source", "job_sources", ["source"])
    op.create_index("ix_job_sources_canonical_url", "job_sources", ["canonical_url"])

    op.create_table(
        "ingestion_sync_runs",
        sa.Column("id", sa.Uuid(as_uuid=True), primary_key=True, nullable=False),
        sa.Column("run_type", sa.String(length=32), nullable=False, server_default="sync_all"),
        sa.Column("provider_filter", sa.String(length=64), nullable=True),
        sa.Column("boards_attempted", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("boards_succeeded", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("boards_failed", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("jobs_fetched", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("jobs_inserted", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("jobs_updated", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("jobs_skipped", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("duplicates_detected", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("jobs_merged", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("jobs_quarantined", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("jobs_expired", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("jobs_reactivated", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("invalid_urls", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("duration_ms", sa.Integer(), nullable=True),
        sa.Column("error_summary", sa.Text(), nullable=True),
        sa.Column("details", sa.JSON(), nullable=False, server_default=sa.text("'{}'")),
        sa.Column("started_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.Column("finished_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
    )


def downgrade() -> None:
    op.drop_table("ingestion_sync_runs")
    op.drop_index("ix_job_sources_canonical_url", table_name="job_sources")
    op.drop_index("ix_job_sources_source", table_name="job_sources")
    op.drop_index("ix_job_sources_job_id", table_name="job_sources")
    op.drop_table("job_sources")

    for idx in (
        "ix_jobs_deduplication_group_id",
        "ix_jobs_fingerprint",
        "ix_jobs_description_hash",
        "ix_jobs_status",
        "ix_jobs_seniority",
        "ix_jobs_employment_type",
        "ix_jobs_canonical_url",
        "ix_jobs_workplace_type",
        "ix_jobs_country_code",
        "ix_jobs_company_name",
        "ix_jobs_normalized_title",
    ):
        op.drop_index(idx, table_name="jobs")

    for col in (
        "closed_at",
        "expires_at",
        "published_at",
        "extraction_version",
        "source_confidence",
        "data_quality_score",
        "deduplication_group_id",
        "fingerprint",
        "description_hash",
        "quarantine_reason",
        "status",
        "benefits",
        "equity_available",
        "compensation_type",
        "salary_period",
        "salary_currency",
        "salary_max",
        "salary_min",
        "qualifications",
        "responsibilities",
        "skills",
        "seniority",
        "category",
        "department",
        "experience_level",
        "employment_type",
        "description_html",
        "canonical_url",
        "eligible_countries",
        "remote_scope",
        "workplace_type",
        "longitude",
        "latitude",
        "address",
        "region",
        "city",
        "country_code",
        "country",
        "company_size",
        "company_industry",
        "company_description",
        "company_logo",
        "company_domain",
        "normalized_title",
    ):
        op.drop_column("jobs", col)
