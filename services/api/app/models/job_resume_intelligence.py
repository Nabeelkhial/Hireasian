"""Persisted Job-Specific Resume Intelligence snapshots (additive)."""

from __future__ import annotations

import uuid
from datetime import datetime
from typing import Any

from sqlalchemy import JSON, DateTime, ForeignKey, Index, String, UniqueConstraint, func
from sqlalchemy.orm import Mapped, mapped_column
from sqlalchemy.types import Uuid

from app.models.job import Base


class JobResumeAnalysisSnapshot(Base):
    """Historical (candidate, job) JSRI snapshots — never silently rewrite prior rows."""

    __tablename__ = "job_resume_analysis_snapshots"
    __table_args__ = (
        Index(
            "ix_jsri_snap_cand_job_created",
            "candidate_id",
            "job_id",
            "created_at",
        ),
        UniqueConstraint(
            "candidate_id",
            "job_id",
            "source_facts_revision",
            "job_description_revision",
            "engine_version",
            "reviews_revision",
            "coverage_version",
            name="uq_jsri_snap_idempotency",
        ),
    )

    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    candidate_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("candidates.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    job_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("jobs.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    engine_version: Mapped[str] = mapped_column(String(32), nullable=False)
    requirement_extraction_version: Mapped[str] = mapped_column(String(32), nullable=False)
    evidence_map_version: Mapped[str] = mapped_column(String(32), nullable=False)
    coverage_version: Mapped[str] = mapped_column(String(32), nullable=False)
    source_facts_revision: Mapped[str] = mapped_column(String(80), nullable=False, index=True)
    job_description_revision: Mapped[str] = mapped_column(String(80), nullable=False, index=True)
    reviews_revision: Mapped[str] = mapped_column(String(80), nullable=False, index=True)
    status: Mapped[str] = mapped_column(String(32), nullable=False, default="complete")
    result: Mapped[dict[str, Any]] = mapped_column(JSON, nullable=False, default=dict)
    improvement_decisions: Mapped[dict[str, Any]] = mapped_column(JSON, nullable=False, default=dict)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False, index=True
    )
