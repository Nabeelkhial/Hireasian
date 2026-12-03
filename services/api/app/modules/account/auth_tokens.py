"""Issue and consume hashed one-time auth tokens. Never log raw tokens."""

from __future__ import annotations

import hashlib
import secrets
from datetime import datetime, timedelta, timezone
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.auth_token import AuthToken

PURPOSE_PASSWORD_RESET = "password_reset"
PURPOSE_EMAIL_VERIFY = "email_verify"

_TTL = {
    PURPOSE_PASSWORD_RESET: timedelta(hours=1),
    PURPOSE_EMAIL_VERIFY: timedelta(hours=24),
}


def hash_token(raw: str) -> str:
    return hashlib.sha256(raw.encode("utf-8")).hexdigest()


def issue_auth_token(
    session: Session,
    *,
    candidate_id: UUID,
    purpose: str,
) -> str:
    """Create a one-time token; returns the raw secret (caller must not log it)."""
    if purpose not in _TTL:
        raise ValueError(f"unknown purpose: {purpose}")
    # Invalidate prior unused tokens for same purpose
    prior = session.scalars(
        select(AuthToken).where(
            AuthToken.candidate_id == candidate_id,
            AuthToken.purpose == purpose,
            AuthToken.used_at.is_(None),
        )
    ).all()
    now = datetime.now(timezone.utc)
    for row in prior:
        row.used_at = now
    raw = secrets.token_urlsafe(32)
    session.add(
        AuthToken(
            candidate_id=candidate_id,
            purpose=purpose,
            token_hash=hash_token(raw),
            expires_at=now + _TTL[purpose],
        )
    )
    session.flush()
    return raw


def consume_auth_token(
    session: Session,
    *,
    raw_token: str,
    purpose: str,
) -> AuthToken | None:
    now = datetime.now(timezone.utc)
    row = session.scalar(
        select(AuthToken).where(
            AuthToken.token_hash == hash_token(raw_token),
            AuthToken.purpose == purpose,
        )
    )
    if row is None or row.used_at is not None:
        return None
    exp = row.expires_at
    if exp.tzinfo is None:
        exp = exp.replace(tzinfo=timezone.utc)
    if exp < now:
        return None
    row.used_at = now
    session.flush()
    return row
