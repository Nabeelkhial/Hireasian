"""Durable marketplace analytics events + verification applications."""

from __future__ import annotations

import uuid
from datetime import datetime
from typing import Any

from sqlalchemy import JSON, Boolean, DateTime, ForeignKey, String, Text, UniqueConstraint, func
from sqlalchemy.orm import Mapped, mapped_column
from sqlalchemy.types import Uuid

from app.models.job import Base


class MarketplaceEvent(Base):
    """Append-only marketplace event — idempotent via idempotency_key."""

    __tablename__ = "marketplace_events"
    __table_args__ = (
        UniqueConstraint("idempotency_key", name="uq_marketplace_events_idempotency"),
    )

    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    event_name: Mapped[str] = mapped_column(String(64), nullable=False, index=True)
    event_version: Mapped[str] = mapped_column(String(32), nullable=False, default="marketplace-1.0")
    occurred_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False, index=True
    )
    actor_type: Mapped[str] = mapped_column(String(32), nullable=False, default="")  # candidate|employer|system|ops
    actor_id: Mapped[str | None] = mapped_column(String(64), nullable=True, index=True)
    organization_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("organizations.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )
    job_id: Mapped[uuid.UUID | None] = mapped_column(Uuid(as_uuid=True), nullable=True, index=True)
    candidate_id: Mapped[uuid.UUID | None] = mapped_column(Uuid(as_uuid=True), nullable=True, index=True)
    source: Mapped[str] = mapped_column(String(64), nullable=False, default="api")
    properties: Mapped[dict[str, Any]] = mapped_column(JSON, nullable=False, default=dict)
    idempotency_key: Mapped[str] = mapped_column(String(128), nullable=False)


class OrganizationVerificationApplication(Base):
    """Structured verification request — domain alone never grants verified."""

    __tablename__ = "organization_verification_applications"

    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    organization_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("organizations.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    submitted_by_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("employer_users.id", ondelete="SET NULL"),
        nullable=True,
    )
    # pending | approved | rejected | withdrawn
    status: Mapped[str] = mapped_column(String(32), nullable=False, default="pending", index=True)
    legal_name: Mapped[str] = mapped_column(String(256), nullable=False, default="")
    website: Mapped[str | None] = mapped_column(String(512), nullable=True)
    claimed_domain: Mapped[str | None] = mapped_column(String(256), nullable=True)
    business_email: Mapped[str | None] = mapped_column(String(320), nullable=True)
    business_email_domain_match: Mapped[bool] = mapped_column(
        Boolean, nullable=False, default=False, server_default="false"
    )
    headquarters: Mapped[str | None] = mapped_column(String(256), nullable=True)
    company_size: Mapped[str | None] = mapped_column(String(64), nullable=True)
    industry: Mapped[str | None] = mapped_column(String(128), nullable=True)
    notes: Mapped[str | None] = mapped_column(Text, nullable=True)
    reviewer_notes: Mapped[str | None] = mapped_column(Text, nullable=True)
    reviewed_by: Mapped[str | None] = mapped_column(String(128), nullable=True)  # ops actor label
    reviewed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now(), nullable=False
    )
