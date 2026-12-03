"""Job-specific resume versions (tailoring)

Revision ID: 20261202_0026
Revises: 20261202_0025
Create Date: 2026-12-02

Additive only. Does not alter master resume columns, match-1.0, RI, or JSRI.
"""

from __future__ import annotations

from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = "20261202_0026"
down_revision: Union[str, None] = "20261202_0025"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "job_resume_versions",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("candidate_id", sa.Uuid(), nullable=False),
        sa.Column("job_id", sa.Uuid(), nullable=False),
        sa.Column("jsri_snapshot_id", sa.Uuid(), nullable=True),
        sa.Column("status", sa.String(length=32), nullable=False),
        sa.Column("label", sa.String(length=64), nullable=False),
        sa.Column("tailoring_engine_version", sa.String(length=32), nullable=False),
        sa.Column("suggestion_ruleset_version", sa.String(length=32), nullable=False),
        sa.Column("source_facts_revision", sa.String(length=80), nullable=False),
        sa.Column("job_description_revision", sa.String(length=80), nullable=False),
        sa.Column("document", sa.JSON(), nullable=False),
        sa.Column("markdown", sa.Text(), nullable=True),
        sa.Column("suggestions", sa.JSON(), nullable=False),
        sa.Column("change_history", sa.JSON(), nullable=False),
        sa.Column("decisions", sa.JSON(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.Column("approved_at", sa.DateTime(timezone=True), nullable=True),
        sa.ForeignKeyConstraint(["candidate_id"], ["candidates.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["job_id"], ["jobs.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(
            ["jsri_snapshot_id"],
            ["job_resume_analysis_snapshots.id"],
            ondelete="SET NULL",
        ),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint(
            "candidate_id",
            "job_id",
            "source_facts_revision",
            "tailoring_engine_version",
            "label",
            name="uq_jrv_idempotency_label",
        ),
    )
    op.create_index("ix_job_resume_versions_candidate_id", "job_resume_versions", ["candidate_id"])
    op.create_index("ix_job_resume_versions_job_id", "job_resume_versions", ["job_id"])
    op.create_index(
        "ix_job_resume_versions_jsri_snapshot_id",
        "job_resume_versions",
        ["jsri_snapshot_id"],
    )
    op.create_index("ix_job_resume_versions_status", "job_resume_versions", ["status"])
    op.create_index(
        "ix_job_resume_versions_source_facts_revision",
        "job_resume_versions",
        ["source_facts_revision"],
    )
    op.create_index(
        "ix_job_resume_versions_job_description_revision",
        "job_resume_versions",
        ["job_description_revision"],
    )
    op.create_index("ix_job_resume_versions_created_at", "job_resume_versions", ["created_at"])
    op.create_index(
        "ix_jrv_cand_job_created",
        "job_resume_versions",
        ["candidate_id", "job_id", "created_at"],
    )


def downgrade() -> None:
    op.drop_index("ix_jrv_cand_job_created", table_name="job_resume_versions")
    op.drop_index("ix_job_resume_versions_created_at", table_name="job_resume_versions")
    op.drop_index(
        "ix_job_resume_versions_job_description_revision",
        table_name="job_resume_versions",
    )
    op.drop_index(
        "ix_job_resume_versions_source_facts_revision",
        table_name="job_resume_versions",
    )
    op.drop_index("ix_job_resume_versions_status", table_name="job_resume_versions")
    op.drop_index("ix_job_resume_versions_jsri_snapshot_id", table_name="job_resume_versions")
    op.drop_index("ix_job_resume_versions_job_id", table_name="job_resume_versions")
    op.drop_index("ix_job_resume_versions_candidate_id", table_name="job_resume_versions")
    op.drop_table("job_resume_versions")
