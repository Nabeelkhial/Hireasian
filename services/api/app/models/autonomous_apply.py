"""Autonomous apply consent, campaigns, and attempt audit."""

from __future__ import annotations

import uuid
from datetime import datetime
from typing import Any

from sqlalchemy import Boolean, DateTime, ForeignKey, Integer, String, Text, func
from sqlalchemy.orm import Mapped, mapped_column
from sqlalchemy.types import JSON, Uuid

from app.models.job import Base


class AutonomousApplyConsent(Base):
    __tablename__ = "autonomous_apply_consents"

    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    candidate_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("candidates.id", ondelete="CASCADE"), nullable=False, index=True
    )
    consent_version: Mapped[str] = mapped_column(String(32), nullable=False)
    terms_version: Mapped[str] = mapped_column(String(32), nullable=False)
    granted_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    revoked_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    channels: Mapped[list[Any]] = mapped_column(JSON, nullable=False, default=list)
    resume_and_profile_usage: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    permitted_job_categories: Mapped[list[Any]] = mapped_column(JSON, nullable=False, default=list)
    permitted_locations: Mapped[list[Any]] = mapped_column(JSON, nullable=False, default=list)
    salary_preferences: Mapped[dict[str, Any]] = mapped_column(JSON, nullable=False, default=dict)
    work_authorization_instructions: Mapped[str] = mapped_column(Text, nullable=False, default="")
    daily_limit: Mapped[int] = mapped_column(Integer, nullable=False, default=5)
    monthly_limit: Mapped[int] = mapped_column(Integer, nullable=False, default=40)
    answer_generation_authorized: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    browser_automation_authorized: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    audit: Mapped[list[Any]] = mapped_column(JSON, nullable=False, default=list)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now(), nullable=False
    )


class ApplicationCampaign(Base):
    __tablename__ = "application_campaigns"

    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    candidate_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("candidates.id", ondelete="CASCADE"), nullable=False, index=True
    )
    name: Mapped[str] = mapped_column(String(128), nullable=False)
    status: Mapped[str] = mapped_column(String(32), nullable=False, default="active")
    filters: Mapped[dict[str, Any]] = mapped_column(JSON, nullable=False, default=dict)
    daily_limit: Mapped[int] = mapped_column(Integer, nullable=False, default=5)
    monthly_limit: Mapped[int] = mapped_column(Integer, nullable=False, default=40)
    paused_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now(), nullable=False
    )


class ApplicationAttempt(Base):
    __tablename__ = "application_attempts"

    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    application_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("applications.id", ondelete="CASCADE"), nullable=False, index=True
    )
    attempt_no: Mapped[int] = mapped_column(Integer, nullable=False)
    adapter_id: Mapped[str] = mapped_column(String(64), nullable=False)
    status: Mapped[str] = mapped_column(String(32), nullable=False)
    idempotency_key: Mapped[str] = mapped_column(String(128), nullable=False, unique=True)
    request_meta: Mapped[dict[str, Any]] = mapped_column(JSON, nullable=False, default=dict)
    response_meta: Mapped[dict[str, Any]] = mapped_column(JSON, nullable=False, default=dict)
    error_class: Mapped[str | None] = mapped_column(String(64), nullable=True)
    error_detail: Mapped[str | None] = mapped_column(Text, nullable=True)
    provider_reference: Mapped[str | None] = mapped_column(String(256), nullable=True)
    started_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    finished_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
