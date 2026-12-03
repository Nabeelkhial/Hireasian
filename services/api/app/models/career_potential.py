"""Career Potential Intelligence snapshots and development plans."""

from __future__ import annotations

import uuid
from datetime import datetime
from typing import Any

from sqlalchemy import JSON, DateTime, ForeignKey, Index, String, Text, UniqueConstraint, func
from sqlalchemy.orm import Mapped, mapped_column
from sqlalchemy.types import Uuid

from app.models.job import Base


class CareerPotentialSnapshot(Base):
    __tablename__ = "career_potential_snapshots"
    __table_args__ = (
        UniqueConstraint(
            "candidate_id",
            "source_facts_revision",
            "engine_version",
            "occupation_pack_version",
            "pathway_ruleset_version",
            name="uq_cpi_snap_idempotency",
        ),
        Index("ix_cpi_cand_created", "candidate_id", "created_at"),
    )

    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    candidate_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("candidates.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    engine_version: Mapped[str] = mapped_column(String(32), nullable=False)
    pathway_ruleset_version: Mapped[str] = mapped_column(String(32), nullable=False)
    occupation_pack_version: Mapped[str] = mapped_column(String(64), nullable=False)
    readiness_version: Mapped[str] = mapped_column(String(32), nullable=False)
    taxonomy_pack_version: Mapped[str] = mapped_column(String(64), nullable=False)
    source_facts_revision: Mapped[str] = mapped_column(String(80), nullable=False, index=True)
    status: Mapped[str] = mapped_column(String(32), nullable=False, default="complete")
    result: Mapped[dict[str, Any]] = mapped_column(JSON, nullable=False, default=dict)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False, index=True
    )


class CareerDevelopmentPlan(Base):
    __tablename__ = "career_development_plans"
    __table_args__ = (Index("ix_cdp_cand_updated", "candidate_id", "updated_at"),)

    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    candidate_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("candidates.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    snapshot_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("career_potential_snapshots.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )
    pathway_id: Mapped[str] = mapped_column(String(80), nullable=False, index=True)
    title: Mapped[str] = mapped_column(String(200), nullable=False, default="")
    status: Mapped[str] = mapped_column(String(32), nullable=False, default="active", index=True)
    horizon: Mapped[str] = mapped_column(String(32), nullable=False, default="medium")  # short|medium|long
    # goals, milestones, activities, evidence, candidate edits
    body: Mapped[dict[str, Any]] = mapped_column(JSON, nullable=False, default=dict)
    revision_history: Mapped[list[Any]] = mapped_column(JSON, nullable=False, default=list)
    notes: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now(), nullable=False
    )
