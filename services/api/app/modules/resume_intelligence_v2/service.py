"""Persist / load Resume Intelligence V2 snapshots."""

from __future__ import annotations

import hashlib
import json
from datetime import datetime, timedelta, timezone
from typing import Any
from uuid import UUID, uuid4

from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.models.candidate import Candidate
from app.models.resume_intelligence import ResumeAnalysisSnapshot
from app.modules.resume_intelligence_v2.analyze import analyze_resume_intelligence, facts_fingerprint
from app.modules.resume_intelligence_v2.versions import ENGINE_VERSION, RULESET_VERSION, TAXONOMY_PACK_VERSION


def reviews_fingerprint(reviews: dict[str, Any] | None) -> str:
    blob = json.dumps(reviews or {}, sort_keys=True, ensure_ascii=False)
    return "sha256:" + hashlib.sha256(blob.encode("utf-8")).hexdigest()


def _snapshot_recency_order():
    """Newest first. ``id`` breaks same-second ``created_at`` ties (SQLite/Postgres)."""
    return (
        ResumeAnalysisSnapshot.created_at.desc(),
        ResumeAnalysisSnapshot.id.desc(),
    )


def _latest_reviews(session: Session, candidate_id: UUID) -> dict[str, str]:
    row = session.scalar(
        select(ResumeAnalysisSnapshot)
        .where(ResumeAnalysisSnapshot.candidate_id == candidate_id)
        .order_by(*_snapshot_recency_order())
        .limit(1)
    )
    if row is None:
        return {}
    return dict(row.skill_reviews or {})


def get_latest_snapshot(session: Session, candidate: Candidate) -> ResumeAnalysisSnapshot | None:
    """Latest snapshot for a candidate: max(created_at, id) among their rows.

    Note: latest is chronological, not necessarily current-facts. Prefer
    ``analyze_and_store(..., force=False)`` when the caller needs a snapshot
    aligned to the candidate's current ``resume_facts``.
    """
    return session.scalar(
        select(ResumeAnalysisSnapshot)
        .where(ResumeAnalysisSnapshot.candidate_id == candidate.id)
        .order_by(*_snapshot_recency_order())
        .limit(1)
    )


def list_snapshots(
    session: Session,
    candidate: Candidate,
    *,
    limit: int = 20,
) -> list[ResumeAnalysisSnapshot]:
    lim = max(1, min(int(limit), 100))
    return list(
        session.scalars(
            select(ResumeAnalysisSnapshot)
            .where(ResumeAnalysisSnapshot.candidate_id == candidate.id)
            .order_by(*_snapshot_recency_order())
            .limit(lim)
        ).all()
    )


def get_snapshot_for_candidate(
    session: Session,
    candidate: Candidate,
    snapshot_id: UUID,
) -> ResumeAnalysisSnapshot | None:
    return session.scalar(
        select(ResumeAnalysisSnapshot).where(
            ResumeAnalysisSnapshot.id == snapshot_id,
            ResumeAnalysisSnapshot.candidate_id == candidate.id,
        )
    )


def analyze_and_store(
    session: Session,
    candidate: Candidate,
    *,
    force: bool = False,
) -> ResumeAnalysisSnapshot:
    """Compute and persist an analysis snapshot.

    Idempotent on ``(candidate, facts_fingerprint, engine, ruleset, skill_reviews)``
    unless ``force=True`` (ops/debug only — always inserts a new historical row).

    Default ``force=False`` reuses a matching row so unchanged facts do not create
    duplicate snapshots. When facts change, a new row is appended; prior rows remain
    readable via ``list_snapshots`` / ``get_snapshot_for_candidate``.
    """
    fp = facts_fingerprint(candidate.resume_facts or [])
    reviews = _latest_reviews(session, candidate.id)

    rev_fp = reviews_fingerprint(reviews)
    if not force:
        existing = session.scalar(
            select(ResumeAnalysisSnapshot)
            .where(
                ResumeAnalysisSnapshot.candidate_id == candidate.id,
                ResumeAnalysisSnapshot.source_facts_revision == fp,
                ResumeAnalysisSnapshot.engine_version == ENGINE_VERSION,
                ResumeAnalysisSnapshot.ruleset_version == RULESET_VERSION,
                ResumeAnalysisSnapshot.reviews_revision == rev_fp,
            )
            .order_by(*_snapshot_recency_order())
            .limit(1)
        )
        if existing is not None:
            return existing

    payload = analyze_resume_intelligence(
        candidate_id=str(candidate.id),
        facts=candidate.resume_facts or [],
        resume_text=candidate.resume_text,
        resume_status=candidate.resume_status,
        prior_skill_reviews=reviews,
    )
    return _insert(session, candidate, fp, payload, reviews)


def _next_created_at(session: Session, candidate_id: UUID) -> datetime:
    """Monotonic per-candidate timestamp so 'latest' never ties with the prior row."""
    now = datetime.now(timezone.utc)
    latest = session.scalar(
        select(ResumeAnalysisSnapshot)
        .where(ResumeAnalysisSnapshot.candidate_id == candidate_id)
        .order_by(*_snapshot_recency_order())
        .limit(1)
    )
    if latest is not None and latest.created_at is not None:
        prior = latest.created_at
        if prior.tzinfo is None:
            prior = prior.replace(tzinfo=timezone.utc)
        if prior >= now:
            return prior + timedelta(microseconds=1)
    return now


def _insert(
    session: Session,
    candidate: Candidate,
    fp: str,
    payload: dict[str, Any],
    reviews: dict[str, str],
) -> ResumeAnalysisSnapshot:
    rev_fp = reviews_fingerprint(reviews)
    row = ResumeAnalysisSnapshot(
        id=uuid4(),
        candidate_id=candidate.id,
        engine_version=ENGINE_VERSION,
        ruleset_version=RULESET_VERSION,
        taxonomy_pack_version=TAXONOMY_PACK_VERSION,
        source_facts_revision=fp,
        reviews_revision=rev_fp,
        status="complete",
        result=payload,
        skill_reviews=dict(reviews),
        created_at=_next_created_at(session, candidate.id),
    )
    # Align payload id with row
    payload = dict(payload)
    payload["snapshot_id"] = str(row.id)
    row.result = payload
    try:
        with session.begin_nested():
            session.add(row)
            session.flush()
    except IntegrityError:
        # Concurrent identical analyze — reuse the row that won the unique race.
        existing = session.scalar(
            select(ResumeAnalysisSnapshot)
            .where(
                ResumeAnalysisSnapshot.candidate_id == candidate.id,
                ResumeAnalysisSnapshot.source_facts_revision == fp,
                ResumeAnalysisSnapshot.engine_version == ENGINE_VERSION,
                ResumeAnalysisSnapshot.ruleset_version == RULESET_VERSION,
                ResumeAnalysisSnapshot.reviews_revision == rev_fp,
            )
            .order_by(*_snapshot_recency_order())
            .limit(1)
        )
        if existing is None:
            raise
        return existing
    return row


def apply_skill_review(
    session: Session,
    candidate: Candidate,
    *,
    skill_id: str,
    decision: str,
) -> ResumeAnalysisSnapshot:
    if decision not in ("confirm", "reject"):
        raise ValueError("decision must be confirm or reject")
    latest = get_latest_snapshot(session, candidate)
    reviews = dict(latest.skill_reviews or {}) if latest else {}
    reviews[skill_id] = decision
    # Re-analyze with reviews; always new snapshot (history preserved)
    payload = analyze_resume_intelligence(
        candidate_id=str(candidate.id),
        facts=candidate.resume_facts or [],
        resume_text=candidate.resume_text,
        resume_status=candidate.resume_status,
        prior_skill_reviews=reviews,
    )
    fp = facts_fingerprint(candidate.resume_facts or [])
    return _insert(session, candidate, fp, payload, reviews)


def snapshot_ids(row: ResumeAnalysisSnapshot) -> set[str]:
    """All skill ids referenced by a snapshot (for mute validation)."""
    found: set[str] = set()

    def walk(node: Any) -> None:
        if isinstance(node, dict):
            sid = node.get("skill_id")
            if isinstance(sid, str):
                found.add(sid)
            for v in node.values():
                walk(v)
        elif isinstance(node, list):
            for v in node:
                walk(v)

    walk(row.result or {})
    return found


def snapshot_public(
    row: ResumeAnalysisSnapshot, muted_skills: set[str] | None = None
) -> dict[str, Any]:
    data = dict(row.result or {})
    data["snapshot_id"] = str(row.id)
    data["skill_reviews"] = dict(row.skill_reviews or {})
    data["stored_at"] = row.created_at.isoformat() if row.created_at else None
    muted = muted_skills or set()
    items = list(data.get("items_needing_review") or [])
    data["items_needing_review"] = [i for i in items if i.get("skill_id") not in muted]
    data["muted_items"] = [i for i in items if i.get("skill_id") in muted]
    return data
