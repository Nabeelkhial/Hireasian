"""Job-specific resume versions — additive; never silently overwrite master resume."""

from __future__ import annotations

import uuid
from datetime import datetime
from typing import Any

from sqlalchemy import JSON, DateTime, ForeignKey, Index, String, Text, UniqueConstraint, func
from sqlalchemy.orm import Mapped, mapped_column
from sqlalchemy.types import Uuid

from app.models.job import Base


class JobResumeVersion(Base):
    """Candidate-owned tailored resume draft/approved version for a specific job.

    Master resume remains on ``candidates.resume_*``. Promoting to master is
    explicit and out of band from auto-apply of suggestions.
    """

    __tablename__ = "job_resume_versions"
    __table_args__ = (
        Index("ix_jrv_cand_job_created", "candidate_id", "job_id", "created_at"),
        UniqueConstraint(
            "candidate_id",
            "job_id",
            "source_facts_revision",
            "tailoring_engine_version",
            "label",
            name="uq_jrv_idempotency_label",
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
    jsri_snapshot_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("job_resume_analysis_snapshots.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )
    # draft | approved | archived
    status: Mapped[str] = mapped_column(String(32), nullable=False, default="draft", index=True)
    label: Mapped[str] = mapped_column(String(64), nullable=False, default="draft")
    tailoring_engine_version: Mapped[str] = mapped_column(String(32), nullable=False)
    suggestion_ruleset_version: Mapped[str] = mapped_column(String(32), nullable=False)
    source_facts_revision: Mapped[str] = mapped_column(String(80), nullable=False, index=True)
    job_description_revision: Mapped[str] = mapped_column(String(80), nullable=False, index=True)
    # Document shape matches candidates.resume_document
    document: Mapped[dict[str, Any]] = mapped_column(JSON, nullable=False, default=dict)
    markdown: Mapped[str | None] = mapped_column(Text, nullable=True)
    # Pending + decided suggestions
    suggestions: Mapped[list[Any]] = mapped_column(JSON, nullable=False, default=list)
    # Append-only change log: [{at, suggestion_id, decision, before, after, path}]
    change_history: Mapped[list[Any]] = mapped_column(JSON, nullable=False, default=list)
    # suggestion_id -> accept|reject|edit
    decisions: Mapped[dict[str, Any]] = mapped_column(JSON, nullable=False, default=dict)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False, index=True
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now(), nullable=False
    )
    approved_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
