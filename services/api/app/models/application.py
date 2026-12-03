from __future__ import annotations

import uuid
from datetime import datetime
from typing import Any

from sqlalchemy import JSON, Boolean, DateTime, ForeignKey, String, UniqueConstraint, func
from sqlalchemy.orm import Mapped, mapped_column
from sqlalchemy.types import Uuid

from app.models.job import Base


class Application(Base):
    __tablename__ = "applications"
    __table_args__ = (
        UniqueConstraint("device_id", "job_id", name="uq_applications_device_job"),
    )

    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    # Owner key: auth_sub when logged in, else device id
    device_id: Mapped[str] = mapped_column(String(128), nullable=False, index=True)
    job_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("jobs.id", ondelete="CASCADE"),
        nullable=False,
    )
    mode: Mapped[str] = mapped_column(String(16), nullable=False)
    status: Mapped[str] = mapped_column(String(32), nullable=False)
    # partner_api | assisted | email — only assisted is built in MVP
    submission_channel: Mapped[str] = mapped_column(String(32), nullable=False, default="assisted")
    approved_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    confirmed: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    # Candidate-provided answers (right-to-work never inferred)
    answers: Mapped[dict[str, Any]] = mapped_column(JSON, nullable=False, default=dict)
    # Tailored package for CAppPreview (cover letter, resume excerpt, suggestions)
    package: Mapped[dict[str, Any]] = mapped_column(JSON, nullable=False, default=dict)
    # Phase 21 autonomous apply (additive; assisted remains default)
    application_mode: Mapped[str] = mapped_column(String(32), nullable=False, default="assisted")
    consent_id: Mapped[uuid.UUID | None] = mapped_column(Uuid(as_uuid=True), nullable=True)
    policy_result: Mapped[dict[str, Any]] = mapped_column(JSON, nullable=False, default=dict)
    snapshot: Mapped[dict[str, Any]] = mapped_column(JSON, nullable=False, default=dict)
    execution: Mapped[dict[str, Any]] = mapped_column(JSON, nullable=False, default=dict)
    adapter_id: Mapped[str | None] = mapped_column(String(64), nullable=True)
    provider_reference: Mapped[str | None] = mapped_column(String(256), nullable=True)
    intent_source: Mapped[str] = mapped_column(String(32), nullable=False, default="manual")
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        nullable=False,
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        onupdate=func.now(),
        nullable=False,
    )
