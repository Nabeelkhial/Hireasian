"""Interview scheduling helpers — conflict detection without AI."""

from __future__ import annotations

from datetime import datetime, timedelta, timezone
from typing import Any
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.ats import AtsInterview

INTERVIEW_TYPES = frozenset({"phone", "video", "onsite", "other"})
INTERVIEW_STATUSES = frozenset({"none", "scheduled", "completed", "cancelled"})
ACTIVE_SCHEDULE_STATUSES = frozenset({"scheduled"})


def _participant_emails(participants: list[Any]) -> set[str]:
    emails: set[str] = set()
    for p in participants or []:
        if isinstance(p, dict):
            raw = (p.get("email") or "").strip().lower()
            if raw:
                emails.add(raw)
    return emails


def find_ats_active_overlap(
    session: Session,
    *,
    ats_application_id: UUID,
    scheduled_at: datetime,
    exclude_id: UUID | None = None,
) -> AtsInterview | None:
    if scheduled_at.tzinfo is None:
        scheduled_at = scheduled_at.replace(tzinfo=timezone.utc)
    low = scheduled_at - timedelta(minutes=30)
    high = scheduled_at + timedelta(minutes=30)
    q = select(AtsInterview).where(
        AtsInterview.ats_application_id == ats_application_id,
        AtsInterview.status.in_(tuple(ACTIVE_SCHEDULE_STATUSES)),
        AtsInterview.scheduled_at.is_not(None),
        AtsInterview.scheduled_at >= low,
        AtsInterview.scheduled_at <= high,
    )
    if exclude_id is not None:
        q = q.where(AtsInterview.id != exclude_id)
    return session.scalar(q)


def participant_overlap_warnings(
    session: Session,
    *,
    organization_id: UUID,
    scheduled_at: datetime,
    participants: list[Any],
    exclude_interview_id: UUID | None = None,
) -> list[dict[str, Any]]:
    emails = _participant_emails(participants)
    if not emails or scheduled_at is None:
        return []
    if scheduled_at.tzinfo is None:
        scheduled_at = scheduled_at.replace(tzinfo=timezone.utc)
    low = scheduled_at - timedelta(minutes=30)
    high = scheduled_at + timedelta(minutes=30)

    rows = session.scalars(
        select(AtsInterview).where(
            AtsInterview.organization_id == organization_id,
            AtsInterview.status.in_(tuple(ACTIVE_SCHEDULE_STATUSES)),
            AtsInterview.scheduled_at.is_not(None),
            AtsInterview.scheduled_at >= low,
            AtsInterview.scheduled_at <= high,
        )
    ).all()

    warnings: list[dict[str, Any]] = []
    for row in rows:
        if exclude_interview_id is not None and row.id == exclude_interview_id:
            continue
        overlap = emails & _participant_emails(row.participants or [])
        if overlap:
            warnings.append(
                {
                    "interview_id": str(row.id),
                    "ats_application_id": str(row.ats_application_id),
                    "emails": sorted(overlap),
                    "scheduled_at": row.scheduled_at.isoformat() if row.scheduled_at else None,
                }
            )
    return warnings


def ensure_aware(dt: datetime) -> datetime:
    if dt.tzinfo is None:
        return dt.replace(tzinfo=timezone.utc)
    return dt


def validate_interview_window(scheduled_at: datetime, ends_at: datetime | None) -> datetime | None:
    """Return normalized ends_at or raise ValueError when invalid."""
    start = ensure_aware(scheduled_at)
    if ends_at is None:
        return start + timedelta(minutes=45)
    end = ensure_aware(ends_at)
    if end <= start:
        raise ValueError("ends_at must be after scheduled_at")
    return end


def interview_public_out(row: AtsInterview) -> dict[str, Any]:
    return {
        "id": str(row.id),
        "ats_application_id": str(row.ats_application_id),
        "scheduled_at": row.scheduled_at.isoformat() if row.scheduled_at else None,
        "ends_at": row.ends_at.isoformat() if getattr(row, "ends_at", None) else None,
        "timezone": row.timezone,
        "interview_type": row.interview_type,
        "status": row.status,
        "participants": row.participants or [],
        "cancelled_at": row.cancelled_at.isoformat() if row.cancelled_at else None,
        "created_at": row.created_at.isoformat() if row.created_at else None,
        "updated_at": row.updated_at.isoformat() if row.updated_at else None,
        "invitation_delivery": "not_sent",
        "note": "In-app status only — calendar invitations are not emailed without a configured provider",
    }


def interview_employer_out(row: AtsInterview) -> dict[str, Any]:
    data = interview_public_out(row)
    data["notes"] = row.notes
    return data