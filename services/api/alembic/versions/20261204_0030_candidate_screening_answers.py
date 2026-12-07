"""Candidate screening answers cache for assisted WebView autofill.

Revision ID: 20261204_0030
Revises: 20261203_0029
Create Date: 2026-12-04

Additive only. Stores user-verified Q&A for local form fill — never cookies,
passwords, or auto-submit state.
"""

from __future__ import annotations

from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = "20261204_0030"
down_revision: Union[str, None] = "20261203_0029"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "candidate_screening_answers",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("user_id", sa.Uuid(), nullable=False),
        sa.Column("normalized_question_hash", sa.String(length=64), nullable=False),
        sa.Column("normalized_question_text", sa.Text(), nullable=False),
        sa.Column("raw_question_label", sa.Text(), nullable=False),
        sa.Column("answer_value", sa.Text(), nullable=False),
        sa.Column("answer_type", sa.String(length=32), nullable=False),
        sa.Column("source", sa.String(length=32), nullable=False, server_default="user_verified"),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.Column(
            "updated_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.ForeignKeyConstraint(["user_id"], ["candidates.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint(
            "user_id",
            "normalized_question_hash",
            name="uq_candidate_screening_answer_user_hash",
        ),
    )
    op.create_index(
        "ix_candidate_screening_answers_user_id",
        "candidate_screening_answers",
        ["user_id"],
    )
    op.create_index(
        "ix_candidate_screening_answers_hash",
        "candidate_screening_answers",
        ["normalized_question_hash"],
    )


def downgrade() -> None:
    op.drop_index("ix_candidate_screening_answers_hash", table_name="candidate_screening_answers")
    op.drop_index("ix_candidate_screening_answers_user_id", table_name="candidate_screening_answers")
    op.drop_table("candidate_screening_answers")
