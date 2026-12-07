"""Candidate suggestion mutes

Revision ID: 20261203_0029
Revises: 20261202_0028
Create Date: 2026-12-03

Additive only. Mutes are a candidate-side display flag; they do not touch
RI / JSRI snapshots, reviews_revision, or tailored version documents.
"""

from __future__ import annotations

from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = "20261203_0029"
down_revision: Union[str, None] = "20261202_0028"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "candidate_suggestion_mutes",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("candidate_id", sa.Uuid(), nullable=False),
        sa.Column("scope", sa.String(length=24), nullable=False),
        sa.Column("job_id", sa.Uuid(), nullable=True),
        sa.Column("job_key", sa.String(length=40), nullable=False),
        sa.Column("item_key", sa.String(length=128), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.ForeignKeyConstraint(["candidate_id"], ["candidates.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["job_id"], ["jobs.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint(
            "candidate_id", "scope", "job_key", "item_key", name="uq_candidate_suggestion_mute"
        ),
    )
    op.create_index(
        "ix_candidate_suggestion_mutes_candidate_id",
        "candidate_suggestion_mutes",
        ["candidate_id"],
    )


def downgrade() -> None:
    op.drop_index(
        "ix_candidate_suggestion_mutes_candidate_id", table_name="candidate_suggestion_mutes"
    )
    op.drop_table("candidate_suggestion_mutes")
