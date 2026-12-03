"""Resume Intelligence V2 — reviews_revision + idempotency unique key

Revision ID: 20261202_0024
Revises: 20261202_0023
Create Date: 2026-12-02

Additive. Dedupes identical idempotency keys before creating UNIQUE constraint.
Does not alter candidates.resume_facts.
"""

from __future__ import annotations

import hashlib
import json
from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = "20261202_0024"
down_revision: Union[str, None] = "20261202_0023"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def _reviews_fp(reviews) -> str:
    if isinstance(reviews, str):
        try:
            reviews = json.loads(reviews)
        except Exception:
            reviews = {}
    blob = json.dumps(reviews or {}, sort_keys=True, ensure_ascii=False)
    return "sha256:" + hashlib.sha256(blob.encode("utf-8")).hexdigest()


def upgrade() -> None:
    op.add_column(
        "resume_analysis_snapshots",
        sa.Column("reviews_revision", sa.String(length=80), nullable=True),
    )
    conn = op.get_bind()
    rows = conn.execute(
        sa.text("SELECT id, skill_reviews FROM resume_analysis_snapshots")
    ).fetchall()
    for row in rows:
        fp = _reviews_fp(row[1])
        conn.execute(
            sa.text("UPDATE resume_analysis_snapshots SET reviews_revision = :fp WHERE id = :id"),
            {"fp": fp, "id": row[0]},
        )
    # Dedupe: keep newest created_at (then id) per idempotency key
    conn.execute(
        sa.text(
            """
            DELETE FROM resume_analysis_snapshots a
            USING resume_analysis_snapshots b
            WHERE a.candidate_id = b.candidate_id
              AND a.source_facts_revision = b.source_facts_revision
              AND a.engine_version = b.engine_version
              AND a.ruleset_version = b.ruleset_version
              AND a.reviews_revision = b.reviews_revision
              AND (
                a.created_at < b.created_at
                OR (a.created_at = b.created_at AND a.id < b.id)
              )
            """
        )
    )
    op.alter_column(
        "resume_analysis_snapshots",
        "reviews_revision",
        existing_type=sa.String(length=80),
        nullable=False,
        server_default="sha256:44136fa355b3678a1146ad16f7e8649e94fb4fc21fe77e8310c060f61caaff8a",
    )
    op.create_index(
        "ix_resume_analysis_snapshots_reviews_revision",
        "resume_analysis_snapshots",
        ["reviews_revision"],
    )
    op.create_unique_constraint(
        "uq_ri_snap_idempotency",
        "resume_analysis_snapshots",
        [
            "candidate_id",
            "source_facts_revision",
            "engine_version",
            "ruleset_version",
            "reviews_revision",
        ],
    )


def downgrade() -> None:
    op.drop_constraint("uq_ri_snap_idempotency", "resume_analysis_snapshots", type_="unique")
    op.drop_index("ix_resume_analysis_snapshots_reviews_revision", table_name="resume_analysis_snapshots")
    op.drop_column("resume_analysis_snapshots", "reviews_revision")
