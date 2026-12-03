"""Resume Intelligence V2 analysis snapshots

Revision ID: 20261202_0023
Revises: 20261202_0022
Create Date: 2026-12-02

Additive only. Does not alter candidates.resume_facts or match-1.0.
"""

from __future__ import annotations

from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = "20261202_0023"
down_revision: Union[str, None] = "20261202_0022"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "resume_analysis_snapshots",
        sa.Column("id", sa.Uuid(as_uuid=True), primary_key=True),
        sa.Column(
            "candidate_id",
            sa.Uuid(as_uuid=True),
            sa.ForeignKey("candidates.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("engine_version", sa.String(length=32), nullable=False),
        sa.Column("ruleset_version", sa.String(length=32), nullable=False),
        sa.Column("taxonomy_pack_version", sa.String(length=64), nullable=False),
        sa.Column("source_facts_revision", sa.String(length=80), nullable=False),
        sa.Column("status", sa.String(length=32), nullable=False, server_default="complete"),
        sa.Column("result", sa.JSON(), nullable=False),
        sa.Column("skill_reviews", sa.JSON(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
    )
    op.create_index("ix_resume_analysis_snapshots_candidate_id", "resume_analysis_snapshots", ["candidate_id"])
    op.create_index(
        "ix_resume_analysis_snapshots_source_facts_revision",
        "resume_analysis_snapshots",
        ["source_facts_revision"],
    )
    op.create_index("ix_resume_analysis_snapshots_created_at", "resume_analysis_snapshots", ["created_at"])
    op.create_index(
        "ix_ri_snap_cand_rev_engine",
        "resume_analysis_snapshots",
        ["candidate_id", "source_facts_revision", "engine_version", "ruleset_version"],
    )


def downgrade() -> None:
    op.drop_index("ix_ri_snap_cand_rev_engine", table_name="resume_analysis_snapshots")
    op.drop_index("ix_resume_analysis_snapshots_created_at", table_name="resume_analysis_snapshots")
    op.drop_index(
        "ix_resume_analysis_snapshots_source_facts_revision",
        table_name="resume_analysis_snapshots",
    )
    op.drop_index("ix_resume_analysis_snapshots_candidate_id", table_name="resume_analysis_snapshots")
    op.drop_table("resume_analysis_snapshots")
