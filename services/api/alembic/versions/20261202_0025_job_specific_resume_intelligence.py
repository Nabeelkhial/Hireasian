"""Job-Specific Resume Intelligence snapshots

Revision ID: 20261202_0025
Revises: 20261202_0024
Create Date: 2026-12-02

Additive only. Does not alter match-1.0, resume_facts, or RI candidate snapshots.
"""

from __future__ import annotations

from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = "20261202_0025"
down_revision: Union[str, None] = "20261202_0024"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "job_resume_analysis_snapshots",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("candidate_id", sa.Uuid(), nullable=False),
        sa.Column("job_id", sa.Uuid(), nullable=False),
        sa.Column("engine_version", sa.String(length=32), nullable=False),
        sa.Column("requirement_extraction_version", sa.String(length=32), nullable=False),
        sa.Column("evidence_map_version", sa.String(length=32), nullable=False),
        sa.Column("coverage_version", sa.String(length=32), nullable=False),
        sa.Column("source_facts_revision", sa.String(length=80), nullable=False),
        sa.Column("job_description_revision", sa.String(length=80), nullable=False),
        sa.Column("reviews_revision", sa.String(length=80), nullable=False),
        sa.Column("status", sa.String(length=32), nullable=False),
        sa.Column("result", sa.JSON(), nullable=False),
        sa.Column("improvement_decisions", sa.JSON(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.ForeignKeyConstraint(["candidate_id"], ["candidates.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["job_id"], ["jobs.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint(
            "candidate_id",
            "job_id",
            "source_facts_revision",
            "job_description_revision",
            "engine_version",
            "reviews_revision",
            "coverage_version",
            name="uq_jsri_snap_idempotency",
        ),
    )
    op.create_index(
        "ix_job_resume_analysis_snapshots_candidate_id",
        "job_resume_analysis_snapshots",
        ["candidate_id"],
    )
    op.create_index(
        "ix_job_resume_analysis_snapshots_job_id",
        "job_resume_analysis_snapshots",
        ["job_id"],
    )
    op.create_index(
        "ix_job_resume_analysis_snapshots_source_facts_revision",
        "job_resume_analysis_snapshots",
        ["source_facts_revision"],
    )
    op.create_index(
        "ix_job_resume_analysis_snapshots_job_description_revision",
        "job_resume_analysis_snapshots",
        ["job_description_revision"],
    )
    op.create_index(
        "ix_job_resume_analysis_snapshots_reviews_revision",
        "job_resume_analysis_snapshots",
        ["reviews_revision"],
    )
    op.create_index(
        "ix_job_resume_analysis_snapshots_created_at",
        "job_resume_analysis_snapshots",
        ["created_at"],
    )
    op.create_index(
        "ix_jsri_snap_cand_job_created",
        "job_resume_analysis_snapshots",
        ["candidate_id", "job_id", "created_at"],
    )


def downgrade() -> None:
    op.drop_index("ix_jsri_snap_cand_job_created", table_name="job_resume_analysis_snapshots")
    op.drop_index("ix_job_resume_analysis_snapshots_created_at", table_name="job_resume_analysis_snapshots")
    op.drop_index(
        "ix_job_resume_analysis_snapshots_reviews_revision",
        table_name="job_resume_analysis_snapshots",
    )
    op.drop_index(
        "ix_job_resume_analysis_snapshots_job_description_revision",
        table_name="job_resume_analysis_snapshots",
    )
    op.drop_index(
        "ix_job_resume_analysis_snapshots_source_facts_revision",
        table_name="job_resume_analysis_snapshots",
    )
    op.drop_index("ix_job_resume_analysis_snapshots_job_id", table_name="job_resume_analysis_snapshots")
    op.drop_index(
        "ix_job_resume_analysis_snapshots_candidate_id",
        table_name="job_resume_analysis_snapshots",
    )
    op.drop_table("job_resume_analysis_snapshots")
