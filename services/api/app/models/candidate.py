from __future__ import annotations

import uuid
from datetime import datetime
from typing import Any

from sqlalchemy import Boolean, DateTime, Integer, JSON, String, Text, UniqueConstraint, func
from sqlalchemy.orm import Mapped, mapped_column
from sqlalchemy.types import Uuid

from app.models.job import Base


class Candidate(Base):
    __tablename__ = "candidates"
    # Migrations made named UNIQUE constraints plus plain indexes; declare them as they exist.
    __table_args__ = (
        UniqueConstraint("auth_sub", name="candidates_auth_sub_key"),
        UniqueConstraint("email", name="candidates_email_key"),
    )

    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    # Supabase `sub` when linked; equals str(id) for local email/password accounts
    auth_sub: Mapped[str] = mapped_column(String(128), nullable=False, index=True)
    email: Mapped[str] = mapped_column(String(320), nullable=False, index=True)
    password_hash: Mapped[str | None] = mapped_column(String(255), nullable=True)

    first: Mapped[str] = mapped_column(String(128), nullable=False, default="")
    last: Mapped[str] = mapped_column(String(128), nullable=False, default="")
    country: Mapped[str] = mapped_column(String(128), nullable=False, default="")
    phone: Mapped[str] = mapped_column(String(64), nullable=False, default="")

    # Structured prefs + parsed resume facts (each fact: kind/value/source/confirmed/evidence)
    profile: Mapped[dict[str, Any]] = mapped_column(JSON, nullable=False, default=dict)
    resume_text: Mapped[str | None] = mapped_column(Text, nullable=True)
    resume_facts: Mapped[list[Any]] = mapped_column(JSON, nullable=False, default=list)

    # Mandatory master resume
    resume_status: Mapped[str] = mapped_column(String(16), nullable=False, default="missing")
    resume_source: Mapped[str] = mapped_column(String(16), nullable=False, default="")
    resume_template_id: Mapped[str] = mapped_column(String(32), nullable=False, default="")
    resume_document: Mapped[dict[str, Any]] = mapped_column(JSON, nullable=False, default=dict)
    resume_file_path: Mapped[str | None] = mapped_column(String(1024), nullable=True)
    resume_file_name: Mapped[str | None] = mapped_column(String(512), nullable=True)
    resume_ready_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)

    # Plan entitlement from store receipts (RevenueCat later). Empty = paywalled.
    plan: Mapped[str] = mapped_column(String(32), nullable=False, default="")
    plus_active: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    plus_trial: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)

    # Daily application prepare quota (system design caps)
    applications_count_day: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    applications_day_key: Mapped[str] = mapped_column(String(10), nullable=False, default="")

    # Legacy monthly tailor counters kept for migration compatibility
    tailor_count_month: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    tailor_month_key: Mapped[str] = mapped_column(String(7), nullable=False, default="")

    # Employer discoverability — opt-in only (never default true)
    discoverable_to_employers: Mapped[bool] = mapped_column(
        Boolean, nullable=False, default=False, server_default="false"
    )
    share_resume_on_apply: Mapped[bool] = mapped_column(
        Boolean, nullable=False, default=True, server_default="true"
    )

    # Phase 21 — assisted (default) | autonomous
    application_mode: Mapped[str] = mapped_column(String(32), nullable=False, default="assisted")
    autonomous_apply_paused: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)

    # Email verification — null means unverified (existing accounts stay null until verified)
    email_verified_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )

    # Soft-delete: scheduled hard purge after 30 days
    deleted_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    deletion_purge_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )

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
