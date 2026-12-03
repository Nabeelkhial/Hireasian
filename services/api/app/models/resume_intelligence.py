"""Persisted Resume Intelligence V2 analysis snapshots (additive)."""

from __future__ import annotations

import uuid
from datetime import datetime
from typing import Any

from sqlalchemy import JSON, DateTime, ForeignKey, Index, String, UniqueConstraint, func
from sqlalchemy.orm import Mapped, mapped_column
from sqlalchemy.types import Uuid

from app.models.job import Base


class ResumeAnalysisSnapshot(Base):
    """Historical snapshots — never silently rewrite prior rows.

    Idempotent on (candidate_id, source_facts_revision, engine_version,
    ruleset_version, reviews_revision). Skill-review changes alter
    reviews_revision so history can append without colliding.
    """

    __tablename__ = "resume_analysis_snapshots"
    __table_args__ = (
        Index(
            "ix_ri_snap_cand_rev_engine",
            "candidate_id",
            "source_facts_revision",
            "engine_version",
            "ruleset_version",
        ),
        UniqueConstraint(
            "candidate_id",
            "source_facts_revision",
            "engine_version",
            "ruleset_version",
            "reviews_revision",
            name="uq_ri_snap_idempotency",
        ),
    )

    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    candidate_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("candidates.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    engine_version: Mapped[str] = mapped_column(String(32), nullable=False)
    ruleset_version: Mapped[str] = mapped_column(String(32), nullable=False)
    taxonomy_pack_version: Mapped[str] = mapped_column(String(64), nullable=False)
    source_facts_revision: Mapped[str] = mapped_column(String(80), nullable=False, index=True)
    reviews_revision: Mapped[str] = mapped_column(String(80), nullable=False, index=True)
    status: Mapped[str] = mapped_column(String(32), nullable=False, default="complete")
    # Full analysis payload (skills, quality, chronology, reviews)
    result: Mapped[dict[str, Any]] = mapped_column(JSON, nullable=False, default=dict)
    # Candidate skill review decisions: { skill_id: confirm|reject }
    skill_reviews: Mapped[dict[str, Any]] = mapped_column(JSON, nullable=False, default=dict)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False, index=True
    )
