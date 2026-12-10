"""User-verified screening Q&A cache for assisted (local WebView) autofill."""

from __future__ import annotations

import uuid
from datetime import datetime

from sqlalchemy import DateTime, ForeignKey, Index, String, Text, UniqueConstraint, func
from sqlalchemy.orm import Mapped, mapped_column
from sqlalchemy.types import Uuid

from app.models.job import Base

ANSWER_TYPES = frozenset({"text", "number", "boolean", "single_select", "multi_select"})


class CandidateScreeningAnswer(Base):
    __tablename__ = "candidate_screening_answers"
    __table_args__ = (
        UniqueConstraint(
            "user_id",
            "normalized_question_hash",
            name="uq_candidate_screening_answer_user_hash",
        ),
        Index("ix_candidate_screening_answers_hash", "normalized_question_hash"),
    )

    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("candidates.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    normalized_question_hash: Mapped[str] = mapped_column(String(64), nullable=False)
    normalized_question_text: Mapped[str] = mapped_column(Text, nullable=False)
    raw_question_label: Mapped[str] = mapped_column(Text, nullable=False)
    answer_value: Mapped[str] = mapped_column(Text, nullable=False)
    answer_type: Mapped[str] = mapped_column(String(32), nullable=False, default="text")
    source: Mapped[str] = mapped_column(String(32), nullable=False, default="user_verified")
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        onupdate=func.now(),
        nullable=False,
    )
