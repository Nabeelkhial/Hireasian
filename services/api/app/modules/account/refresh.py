"""Refresh token issue/rotate/revoke. Raw tokens never logged."""

from __future__ import annotations

import hashlib
import secrets
import uuid
from datetime import datetime, timedelta, timezone

from sqlalchemy import select, update
from sqlalchemy.orm import Session

from app.models.refresh_session import RefreshSession

REFRESH_DAYS = 30
# Concurrent refresh of the same raw token: losers observe replaced_by after FOR UPDATE.
# Within this grace, reject without cascading family revoke so the winner's replacement
# remains usable. After the grace (or once the child is itself rotated/revoked), reuse
# revokes the whole family (theft detection).
REFRESH_REUSE_GRACE_SECONDS = 5.0


def _hash(raw: str) -> str:
    return hashlib.sha256(raw.encode("utf-8")).hexdigest()


def issue_refresh_session(
    session: Session,
    *,
    subject_type: str,
    subject_id: uuid.UUID,
    family_id: uuid.UUID | None = None,
) -> tuple[str, RefreshSession]:
    now = datetime.now(timezone.utc)
    raw = secrets.token_urlsafe(48)
    row = RefreshSession(
        subject_type=subject_type,
        subject_id=subject_id,
        token_hash=_hash(raw),
        family_id=family_id or uuid.uuid4(),
        expires_at=now + timedelta(days=REFRESH_DAYS),
    )
    session.add(row)
    session.flush()
    return raw, row


def revoke_family(session: Session, family_id: uuid.UUID) -> int:
    now = datetime.now(timezone.utc)
    result = session.execute(
        update(RefreshSession)
        .where(
            RefreshSession.family_id == family_id,
            RefreshSession.revoked_at.is_(None),
        )
        .values(revoked_at=now)
    )
    return int(result.rowcount or 0)


def revoke_all_for_subject(
    session: Session, *, subject_type: str, subject_id: uuid.UUID
) -> int:
    now = datetime.now(timezone.utc)
    result = session.execute(
        update(RefreshSession)
        .where(
            RefreshSession.subject_type == subject_type,
            RefreshSession.subject_id == subject_id,
            RefreshSession.revoked_at.is_(None),
        )
        .values(revoked_at=now)
    )
    return int(result.rowcount or 0)


def rotate_refresh_token(session: Session, raw_token: str) -> tuple[str, RefreshSession]:
    """Consume refresh token and issue a rotated replacement.

    Reuse of an already-rotated/revoked token revokes the entire family.
    """
    now = datetime.now(timezone.utc)
    # Serialize consumers of this token under READ COMMITTED.
    # Lock BEFORE validity checks so a waiting transaction re-reads revoked_at /
    # replaced_by after the winner commits (Postgres FOR UPDATE behavior).
    row = session.scalar(
        select(RefreshSession)
        .where(RefreshSession.token_hash == _hash(raw_token))
        .with_for_update()
    )
    if row is None:
        raise ValueError("invalid_refresh")

    # Validity checks happen only after the row lock is held.
    exp = row.expires_at
    if exp.tzinfo is None:
        exp = exp.replace(tzinfo=timezone.utc)

    if row.revoked_at is not None or row.replaced_by is not None:
        # Reuse / concurrent-loser path. Cascade-revoke only for true reuse outside
        # the concurrent grace window (or if the replacement chain already advanced).
        if row.replaced_by is not None:
            child = session.get(RefreshSession, row.replaced_by)
            rotated_at = row.last_used_at or row.revoked_at or now
            if rotated_at.tzinfo is None:
                rotated_at = rotated_at.replace(tzinfo=timezone.utc)
            age = (now - rotated_at).total_seconds()
            child_advanced = bool(
                child is not None
                and (child.replaced_by is not None or child.revoked_at is not None)
            )
            if child_advanced or age >= REFRESH_REUSE_GRACE_SECONDS:
                revoke_family(session, row.family_id)
                session.flush()
        raise ValueError("refresh_reuse")

    if exp < now:
        row.revoked_at = now
        session.flush()
        raise ValueError("refresh_expired")

    # Issue replacement + mark consumed in the same transaction while locked.
    new_raw, new_row = issue_refresh_session(
        session,
        subject_type=row.subject_type,
        subject_id=row.subject_id,
        family_id=row.family_id,
    )
    row.replaced_by = new_row.id
    row.revoked_at = now
    row.last_used_at = now
    session.flush()
    return new_raw, new_row


def revoke_refresh_token(session: Session, raw_token: str) -> bool:
    row = session.scalar(
        select(RefreshSession).where(RefreshSession.token_hash == _hash(raw_token))
    )
    if row is None:
        return False
    if row.revoked_at is None:
        row.revoked_at = datetime.now(timezone.utc)
        session.flush()
    return True
