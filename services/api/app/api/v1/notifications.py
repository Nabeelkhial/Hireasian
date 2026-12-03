"""Candidate in-app notification inbox."""

from __future__ import annotations

from datetime import datetime, timezone
from typing import Any
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, Field
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.auth import get_current_candidate
from app.db import get_session
from app.models.candidate import Candidate
from app.models.notification import Notification
from app.modules.notifications.in_app import get_or_create_preferences
from app.modules.notifications.push_tokens import register_push_token

router = APIRouter(prefix="/notifications", tags=["notifications"])


class PushTokenIn(BaseModel):
    token: str = Field(min_length=8, max_length=512)
    platform: str | None = Field(default=None, description="ios | android | web")


class NotificationOut(BaseModel):
    id: UUID
    kind: str
    title: str
    body: str
    read_at: datetime | None
    created_at: datetime


class PreferencesOut(BaseModel):
    email_enabled: bool
    push_enabled: bool
    in_app_enabled: bool
    updated_at: datetime | None = None


class PreferencesIn(BaseModel):
    email_enabled: bool | None = None
    push_enabled: bool | None = None
    in_app_enabled: bool | None = None


def _notif_out(row: Notification) -> dict[str, Any]:
    return {
        "id": str(row.id),
        "kind": row.kind,
        "title": row.title,
        "body": row.body,
        "read_at": row.read_at.isoformat() if row.read_at else None,
        "created_at": row.created_at.isoformat() if row.created_at else None,
    }


@router.get("")
def list_notifications(
    session: Session = Depends(get_session),
    candidate: Candidate = Depends(get_current_candidate),
    limit: int = Query(50, ge=1, le=100),
    offset: int = Query(0, ge=0),
    unread_only: bool = False,
) -> dict[str, Any]:
    filters = [Notification.candidate_id == candidate.id]
    if unread_only:
        filters.append(Notification.read_at.is_(None))
    total = session.scalar(select(func.count()).where(*filters)) or 0
    q = select(Notification).where(*filters)
    rows = session.scalars(
        q.order_by(Notification.created_at.desc()).limit(limit).offset(offset)
    ).all()
    return {
        "data": [_notif_out(r) for r in rows],
        "meta": {"count": len(rows), "total": int(total), "limit": limit, "offset": offset},
    }


@router.get("/unread-count")
def unread_count(
    session: Session = Depends(get_session),
    candidate: Candidate = Depends(get_current_candidate),
) -> dict[str, Any]:
    n = session.scalar(
        select(func.count()).where(
            Notification.candidate_id == candidate.id,
            Notification.read_at.is_(None),
        )
    )
    return {"data": {"unread_count": int(n or 0)}}


@router.post("/{notification_id}/read")
def mark_read(
    notification_id: UUID,
    session: Session = Depends(get_session),
    candidate: Candidate = Depends(get_current_candidate),
) -> dict[str, Any]:
    row = session.get(Notification, notification_id)
    if row is None or row.candidate_id != candidate.id:
        raise HTTPException(status_code=404, detail="Notification not found")
    if row.read_at is None:
        row.read_at = datetime.now(timezone.utc)
        session.commit()
        session.refresh(row)
    return {"data": _notif_out(row)}


@router.post("/read-all")
def mark_all_read(
    session: Session = Depends(get_session),
    candidate: Candidate = Depends(get_current_candidate),
) -> dict[str, Any]:
    now = datetime.now(timezone.utc)
    rows = session.scalars(
        select(Notification).where(
            Notification.candidate_id == candidate.id,
            Notification.read_at.is_(None),
        )
    ).all()
    for row in rows:
        row.read_at = now
    session.commit()
    return {"data": {"marked": len(rows)}}


@router.post("/push-token")
def save_push_token(
    body: PushTokenIn,
    candidate: Candidate = Depends(get_current_candidate),
) -> dict[str, Any]:
    """Persist push token — outbound push remains blocked until provider is wired."""
    data = register_push_token(
        candidate_id=candidate.id,
        token=body.token.strip(),
        platform=body.platform,
    )
    return {
        "data": data,
        "note": "Push notifications are not sent from this endpoint",
    }


@router.get("/preferences")
def get_preferences(
    session: Session = Depends(get_session),
    candidate: Candidate = Depends(get_current_candidate),
) -> dict[str, Any]:
    prefs = get_or_create_preferences(session, candidate.id)
    session.commit()
    return {
        "data": {
            "email_enabled": prefs.email_enabled,
            "push_enabled": prefs.push_enabled,
            "in_app_enabled": prefs.in_app_enabled,
            "updated_at": prefs.updated_at.isoformat() if prefs.updated_at else None,
        }
    }


@router.put("/preferences")
def update_preferences(
    body: PreferencesIn,
    session: Session = Depends(get_session),
    candidate: Candidate = Depends(get_current_candidate),
) -> dict[str, Any]:
    prefs = get_or_create_preferences(session, candidate.id)
    if body.email_enabled is not None:
        prefs.email_enabled = body.email_enabled
    if body.push_enabled is not None:
        prefs.push_enabled = body.push_enabled
    if body.in_app_enabled is not None:
        prefs.in_app_enabled = body.in_app_enabled
    session.commit()
    session.refresh(prefs)
    return {
        "data": {
            "email_enabled": prefs.email_enabled,
            "push_enabled": prefs.push_enabled,
            "in_app_enabled": prefs.in_app_enabled,
            "updated_at": prefs.updated_at.isoformat() if prefs.updated_at else None,
        },
        "note": "Preferences stored; outbound email/push is not sent from this endpoint",
    }