"""Persist in-app notifications only — never claim email/push delivery."""

from __future__ import annotations

from uuid import UUID, uuid4

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.notification import Notification, NotificationPreference


def emit_in_app_notification(
    session: Session,
    *,
    candidate_id: UUID,
    kind: str,
    title: str,
    body: str,
    idempotency_key: str | None = None,
) -> Notification | None:
    """Create notification row; duplicate idempotency_key → return existing (no-op insert)."""
    prefs = session.get(NotificationPreference, candidate_id)
    if prefs is not None and not prefs.in_app_enabled:
        return None

    if idempotency_key:
        existing = session.scalar(
            select(Notification).where(Notification.idempotency_key == idempotency_key)
        )
        if existing is not None:
            return existing

    row = Notification(
        id=uuid4(),
        candidate_id=candidate_id,
        kind=kind.strip()[:64],
        title=title.strip()[:256],
        body=body,
        idempotency_key=idempotency_key,
    )
    session.add(row)
    session.flush()
    return row


def get_or_create_preferences(session: Session, candidate_id: UUID) -> NotificationPreference:
    row = session.get(NotificationPreference, candidate_id)
    if row is None:
        row = NotificationPreference(candidate_id=candidate_id)
        session.add(row)
        session.flush()
    return row