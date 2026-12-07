"""Candidate-owned suggestion mutes (display-only; never mutates analysis snapshots)."""

from __future__ import annotations

from uuid import UUID

from sqlalchemy import delete, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.models.candidate import Candidate
from app.models.suggestion_mute import GLOBAL_JOB_KEY, MUTE_SCOPES, SuggestionMute


def _job_key(job_id: UUID | None) -> str:
    return str(job_id) if job_id is not None else GLOBAL_JOB_KEY


def _check_scope(scope: str) -> None:
    if scope not in MUTE_SCOPES:
        raise ValueError(f"Unknown mute scope: {scope}")


def _clean_key(item_key: str) -> str:
    key = (item_key or "").strip()
    if not key or len(key) > 128:
        raise ValueError("item_key must be 1-128 characters")
    return key


def _where(candidate: Candidate, scope: str, job_id: UUID | None):
    return (
        SuggestionMute.candidate_id == candidate.id,
        SuggestionMute.scope == scope,
        SuggestionMute.job_key == _job_key(job_id),
    )


def mute(
    session: Session,
    candidate: Candidate,
    scope: str,
    item_key: str,
    job_id: UUID | None = None,
) -> None:
    """Idempotent."""
    _check_scope(scope)
    key = _clean_key(item_key)
    exists = session.scalar(
        select(SuggestionMute.id).where(*_where(candidate, scope, job_id), SuggestionMute.item_key == key)
    )
    if exists is not None:
        return
    try:
        with session.begin_nested():
            session.add(
                SuggestionMute(
                    candidate_id=candidate.id,
                    scope=scope,
                    job_id=job_id,
                    job_key=_job_key(job_id),
                    item_key=key,
                )
            )
            session.flush()
    except IntegrityError:
        pass  # concurrent identical mute — already stored


def unmute(
    session: Session,
    candidate: Candidate,
    scope: str,
    item_key: str,
    job_id: UUID | None = None,
) -> None:
    """Idempotent."""
    _check_scope(scope)
    key = _clean_key(item_key)
    session.execute(
        delete(SuggestionMute).where(*_where(candidate, scope, job_id), SuggestionMute.item_key == key)
    )
    session.flush()


def muted_keys(
    session: Session,
    candidate: Candidate,
    scope: str,
    job_id: UUID | None = None,
) -> set[str]:
    _check_scope(scope)
    return set(
        session.scalars(
            select(SuggestionMute.item_key).where(*_where(candidate, scope, job_id))
        ).all()
    )
