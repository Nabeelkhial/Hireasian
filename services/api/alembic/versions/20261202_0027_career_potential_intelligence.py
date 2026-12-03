"""Career Potential Intelligence snapshots and development plans

Revision ID: 20261202_0027
Revises: 20261202_0026
Create Date: 2026-12-02

Additive only. Does not alter match-1.0, RI, JSRI, or resume facts.
"""

from __future__ import annotations

from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = "20261202_0027"
down_revision: Union[str, None] = "20261202_0026"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "career_potential_snapshots",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("candidate_id", sa.Uuid(), nullable=False),
        sa.Column("engine_version", sa.String(length=32), nullable=False),
        sa.Column("pathway_ruleset_version", sa.String(length=32), nullable=False),
        sa.Column("occupation_pack_version", sa.String(length=64), nullable=False),
        sa.Column("readiness_version", sa.String(length=32), nullable=False),
        sa.Column("taxonomy_pack_version", sa.String(length=64), nullable=False),
        sa.Column("source_facts_revision", sa.String(length=80), nullable=False),
        sa.Column("status", sa.String(length=32), nullable=False),
        sa.Column("result", sa.JSON(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.ForeignKeyConstraint(["candidate_id"], ["candidates.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint(
            "candidate_id",
            "source_facts_revision",
            "engine_version",
            "occupation_pack_version",
            "pathway_ruleset_version",
            name="uq_cpi_snap_idempotency",
        ),
    )
    op.create_index(
        "ix_career_potential_snapshots_candidate_id",
        "career_potential_snapshots",
        ["candidate_id"],
    )
    op.create_index(
        "ix_career_potential_snapshots_source_facts_revision",
        "career_potential_snapshots",
        ["source_facts_revision"],
    )
    op.create_index(
        "ix_career_potential_snapshots_created_at",
        "career_potential_snapshots",
        ["created_at"],
    )
    op.create_index(
        "ix_cpi_cand_created",
        "career_potential_snapshots",
        ["candidate_id", "created_at"],
    )

    op.create_table(
        "career_development_plans",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("candidate_id", sa.Uuid(), nullable=False),
        sa.Column("snapshot_id", sa.Uuid(), nullable=True),
        sa.Column("pathway_id", sa.String(length=80), nullable=False),
        sa.Column("title", sa.String(length=200), nullable=False),
        sa.Column("status", sa.String(length=32), nullable=False),
        sa.Column("horizon", sa.String(length=32), nullable=False),
        sa.Column("body", sa.JSON(), nullable=False),
        sa.Column("revision_history", sa.JSON(), nullable=False),
        sa.Column("notes", sa.Text(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.ForeignKeyConstraint(["candidate_id"], ["candidates.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(
            ["snapshot_id"],
            ["career_potential_snapshots.id"],
            ondelete="SET NULL",
        ),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(
        "ix_career_development_plans_candidate_id",
        "career_development_plans",
        ["candidate_id"],
    )
    op.create_index(
        "ix_career_development_plans_snapshot_id",
        "career_development_plans",
        ["snapshot_id"],
    )
    op.create_index(
        "ix_career_development_plans_pathway_id",
        "career_development_plans",
        ["pathway_id"],
    )
    op.create_index(
        "ix_career_development_plans_status",
        "career_development_plans",
        ["status"],
    )
    op.create_index(
        "ix_cdp_cand_updated",
        "career_development_plans",
        ["candidate_id", "updated_at"],
    )


def downgrade() -> None:
    op.drop_index("ix_cdp_cand_updated", table_name="career_development_plans")
    op.drop_index("ix_career_development_plans_status", table_name="career_development_plans")
    op.drop_index("ix_career_development_plans_pathway_id", table_name="career_development_plans")
    op.drop_index("ix_career_development_plans_snapshot_id", table_name="career_development_plans")
    op.drop_index("ix_career_development_plans_candidate_id", table_name="career_development_plans")
    op.drop_table("career_development_plans")
    op.drop_index("ix_cpi_cand_created", table_name="career_potential_snapshots")
    op.drop_index("ix_career_potential_snapshots_created_at", table_name="career_potential_snapshots")
    op.drop_index(
        "ix_career_potential_snapshots_source_facts_revision",
        table_name="career_potential_snapshots",
    )
    op.drop_index(
        "ix_career_potential_snapshots_candidate_id",
        table_name="career_potential_snapshots",
    )
    op.drop_table("career_potential_snapshots")
