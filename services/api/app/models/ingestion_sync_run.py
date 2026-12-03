from __future__ import annotations

import uuid
from datetime import datetime
from typing import Any

from sqlalchemy import JSON, DateTime, Integer, String, Text, func
from sqlalchemy.orm import Mapped, mapped_column
from sqlalchemy.types import Uuid

from app.models.job import Base


class IngestionSyncRun(Base):
    """Operational metrics for a sync-all or sync-board run."""

    __tablename__ = "ingestion_sync_runs"

    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    run_type: Mapped[str] = mapped_column(String(32), nullable=False, default="sync_all")
    provider_filter: Mapped[str | None] = mapped_column(String(64), nullable=True)
    boards_attempted: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    boards_succeeded: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    boards_failed: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    jobs_fetched: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    jobs_inserted: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    jobs_updated: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    jobs_skipped: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    duplicates_detected: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    jobs_merged: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    jobs_quarantined: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    jobs_expired: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    jobs_reactivated: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    invalid_urls: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    duration_ms: Mapped[int | None] = mapped_column(Integer, nullable=True)
    error_summary: Mapped[str | None] = mapped_column(Text, nullable=True)
    details: Mapped[dict[str, Any]] = mapped_column(JSON, nullable=False, default=dict)
    started_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )
    finished_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )
