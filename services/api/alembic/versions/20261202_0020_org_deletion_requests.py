"""Organization deletion requests

Revision ID: 20261202_0020
Revises: 20261202_0019
Create Date: 2026-12-02
"""

from __future__ import annotations

from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = "20261202_0020"
down_revision: Union[str, None] = "20261202_0019"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "organization_deletion_requests",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("organization_id", sa.Uuid(), nullable=False),
        sa.Column("requested_by_user_id", sa.Uuid(), nullable=False),
        sa.Column("status", sa.String(length=32), nullable=False, server_default="pending"),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.ForeignKeyConstraint(["organization_id"], ["organizations.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["requested_by_user_id"], ["employer_users.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(
        "ix_organization_deletion_requests_organization_id",
        "organization_deletion_requests",
        ["organization_id"],
    )
    op.create_index(
        "ix_organization_deletion_requests_requested_by_user_id",
        "organization_deletion_requests",
        ["requested_by_user_id"],
    )
    op.create_index(
        "ix_organization_deletion_requests_status",
        "organization_deletion_requests",
        ["status"],
    )


def downgrade() -> None:
    op.drop_table("organization_deletion_requests")