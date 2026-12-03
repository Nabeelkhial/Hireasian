"""Interview Intelligence mock sessions (Milestone 2 lab)

Revision ID: 20261202_0028
Revises: 20261202_0027
Create Date: 2026-12-02

Additive only. Does not alter match-1.0, RI, JSRI, tailor, or CPI.
"""

from __future__ import annotations

from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = "20261202_0028"
down_revision: Union[str, None] = "20261202_0027"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "interview_mock_sessions",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("candidate_id", sa.Uuid(), nullable=False),
        sa.Column("job_id", sa.Uuid(), nullable=False),
        sa.Column("engine_version", sa.String(length=32), nullable=False),
        sa.Column("status", sa.String(length=32), nullable=False),
        sa.Column("current_index", sa.Integer(), nullable=False),
        sa.Column("question_count", sa.Integer(), nullable=False),
        sa.Column("plan", sa.JSON(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.ForeignKeyConstraint(["candidate_id"], ["candidates.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["job_id"], ["jobs.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(
        "ix_interview_mock_sessions_candidate_id",
        "interview_mock_sessions",
        ["candidate_id"],
    )
    op.create_index(
        "ix_interview_mock_sessions_job_id",
        "interview_mock_sessions",
        ["job_id"],
    )
    op.create_index(
        "ix_interview_mock_sessions_status",
        "interview_mock_sessions",
        ["status"],
    )
    op.create_index(
        "ix_ii_mock_cand_created",
        "interview_mock_sessions",
        ["candidate_id", "created_at"],
    )

    op.create_table(
        "interview_mock_answers",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("session_id", sa.Uuid(), nullable=False),
        sa.Column("question_id", sa.String(length=64), nullable=False),
        sa.Column("question_index", sa.Integer(), nullable=False),
        sa.Column("answer_text", sa.Text(), nullable=False),
        sa.Column("evaluation", sa.JSON(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.ForeignKeyConstraint(["session_id"], ["interview_mock_sessions.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(
        "ix_interview_mock_answers_session_id",
        "interview_mock_answers",
        ["session_id"],
    )
    op.create_index(
        "ix_interview_mock_answers_question_id",
        "interview_mock_answers",
        ["question_id"],
    )


def downgrade() -> None:
    op.drop_index("ix_interview_mock_answers_question_id", table_name="interview_mock_answers")
    op.drop_index("ix_interview_mock_answers_session_id", table_name="interview_mock_answers")
    op.drop_table("interview_mock_answers")
    op.drop_index("ix_ii_mock_cand_created", table_name="interview_mock_sessions")
    op.drop_index("ix_interview_mock_sessions_status", table_name="interview_mock_sessions")
    op.drop_index("ix_interview_mock_sessions_job_id", table_name="interview_mock_sessions")
    op.drop_index("ix_interview_mock_sessions_candidate_id", table_name="interview_mock_sessions")
    op.drop_table("interview_mock_sessions")