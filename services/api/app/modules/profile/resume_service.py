from __future__ import annotations

from datetime import datetime, timezone
from typing import Any

from sqlalchemy.orm import Session

from app.models.candidate import Candidate
from app.modules.profile.facts import normalize_facts
from app.modules.profile.resume_generate import render_markdown
from app.modules.profile.resume_ready import (
    document_to_facts,
    has_enough_confirmed_facts,
)
from app.platform.outbox import enqueue_outbox


def mark_ready_if_eligible(session: Session, candidate: Candidate, *, reason: str) -> bool:
    """Set resume_status=ready when confirmed facts are sufficient; regenerate markdown."""
    facts = normalize_facts(candidate.resume_facts or [])
    if not has_enough_confirmed_facts(facts):
        if candidate.resume_status != "missing":
            candidate.resume_status = "draft"
        return False

    candidate.resume_facts = facts
    candidate.resume_text = render_markdown(candidate, candidate.resume_document or {})
    candidate.resume_status = "ready"
    candidate.resume_ready_at = datetime.now(timezone.utc)
    enqueue_outbox(
        session,
        event_type="resume.ready",
        aggregate_type="candidate",
        aggregate_id=str(candidate.id),
        payload={"candidate_id": str(candidate.id), "reason": reason},
    )
    enqueue_outbox(
        session,
        event_type="profile.changed",
        aggregate_type="candidate",
        aggregate_id=str(candidate.id),
        payload={"candidate_id": str(candidate.id), "reason": reason},
    )
    return True


def apply_document(
    candidate: Candidate,
    document: dict[str, Any],
    *,
    source: str,
    template_id: str = "",
) -> None:
    candidate.resume_document = document
    candidate.resume_source = source
    candidate.resume_template_id = template_id or candidate.resume_template_id or ""
    facts = document_to_facts(document, source="user_entered" if source == "template" else "resume")
    # Merge with existing confirmed facts that aren't duplicated
    existing = normalize_facts(candidate.resume_facts or [])
    seen = {(f["kind"], f["value"].lower()) for f in facts}
    for f in existing:
        key = (f["kind"], f["value"].lower())
        if key not in seen:
            facts.append(f)
            seen.add(key)
    candidate.resume_facts = facts
    candidate.resume_status = "draft"
    skills = [f["value"] for f in facts if f.get("kind") in {"skill", "skills"} and f.get("confirmed")]
    profile = dict(candidate.profile or {})
    if skills:
        profile["skills"] = skills[:40]
    if document.get("summary"):
        profile["summary"] = str(document["summary"])[:500]
    candidate.profile = profile
