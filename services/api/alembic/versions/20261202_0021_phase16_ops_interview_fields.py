"""Phase 16 — interview ends_at + deletion request review fields

Revision ID: 20261202_0021
Revises: 20261202_0020
Create Date: 2026-12-02

Additive only. Does not drop or rewrite user data.
"""

from __future__ import annotations

from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = "20261202_0021"
down_revision: Union[str, None] = "20261202_0020"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column(
        "ats_interviews",
        sa.Column("ends_at", sa.DateTime(timezone=True), nullable=True),
    )
    op.add_column(
        "organization_deletion_requests",
        sa.Column("assigned_to", sa.String(length=128), nullable=True),
    )
    op.add_column(
        "organization_deletion_requests",
        sa.Column("reviewer_notes", sa.Text(), nullable=True),
    )
    op.add_column(
        "organization_deletion_requests",
        sa.Column("reviewed_by", sa.String(length=128), nullable=True),
    )
    op.add_column(
        "organization_deletion_requests",
        sa.Column("reviewed_at", sa.DateTime(timezone=True), nullable=True),
    )


def downgrade() -> None:
    op.drop_column("organization_deletion_requests", "reviewed_at")
    op.drop_column("organization_deletion_requests", "reviewed_by")
    op.drop_column("organization_deletion_requests", "reviewer_notes")
    op.drop_column("organization_deletion_requests", "assigned_to")
    op.drop_column("ats_interviews", "ends_at")
