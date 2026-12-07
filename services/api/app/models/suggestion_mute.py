from __future__ import annotations

import uuid
from datetime import datetime

from sqlalchemy import DateTime, ForeignKey, String, UniqueConstraint, func
from sqlalchemy.orm import Mapped, mapped_column
from sqlalchemy.types import Uuid

from app.models.job import Base

GLOBAL_JOB_KEY = "__global__"
MUTE_SCOPES = ("ri_skill", "jsri_improvement", "tailor_suggestion")


class SuggestionMute(Base):
    """Candidate-owned "hide this suggestion" flag. Never alters analysis snapshots."""

    __tablename__ = "candidate_suggestion_mutes"
    __table_args__ = (
        UniqueConstraint(
            "candidate_id", "scope", "job_key", "item_key", name="uq_candidate_suggestion_mute"
        ),
    )

    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    candidate_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("candidates.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    scope: Mapped[str] = mapped_column(String(24), nullable=False)
    job_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("jobs.id", ondelete="CASCADE"),
        nullable=True,
    )
    # str(job_id) or "__global__" — keeps the unique constraint portable (NULLs are distinct).
    job_key: Mapped[str] = mapped_column(String(40), nullable=False, default=GLOBAL_JOB_KEY)
    item_key: Mapped[str] = mapped_column(String(128), nullable=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )
