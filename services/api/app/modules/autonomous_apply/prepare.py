"""Deterministic preparation pipeline — no fabricated facts; LLM optional/deferred."""

from __future__ import annotations

import hashlib
import re
from datetime import datetime, timezone
from typing import Any

from app.models.autonomous_apply import AutonomousApplyConsent
from app.models.candidate import Candidate
from app.models.job import Job
from app.platform.workflow import run_workflow

import app.workflows  # noqa: F401


SENSITIVE_MARKERS = (
    "disability",
    "veteran",
    "race",
    "ethnicity",
    "gender",
    "criminal",
    "conviction",
    "sponsorship",
    "visa",
)


def is_sensitive_question(text: str) -> bool:
    """Questions a model must never draft an answer to (the candidate's own saved answer is still used)."""
    return bool(_SENSITIVE_RE.search(text or ""))


# Whole words, so "embrace" or "tracing" don't match "race". Work authorization, pay history and
# personal characteristics are the candidate's to state; a model must never guess them.
_SENSITIVE_RE = re.compile(
    r"\b(?:" + "|".join(SENSITIVE_MARKERS) + r"|authori[sz]ed to work|work authori[sz]ation|right to work|"
    r"work permit|citizenship|citizen|nationality|current salary|salary history|previous salary|"
    r"expected salary|current (?:ctc|compensation)|date of birth|birth ?date|age|religio\w*|"
    r"marital|pregnan\w*|sexual orientation|ethnic\w*|disabilit\w*|veterans?|convicted|"
    r"background check|passport|national id)\b",
    re.I,
)


def build_snapshot(candidate: Candidate, job: Job) -> dict[str, Any]:
    text = candidate.resume_text or ""
    return {
        "candidate_id": str(candidate.id),
        "email": candidate.email,
        "first": candidate.first,
        "last": candidate.last,
        "country": candidate.country,
        # Phone typed on the CV counts when the account has none.
        "phone": candidate.phone or next(
            (str(f.get("value")) for f in candidate.resume_facts or []
             if isinstance(f, dict) and f.get("kind") == "contact" and "@" not in str(f.get("value"))
             and sum(c.isdigit() for c in str(f.get("value"))) >= 7),
            None,
        ),
        "resume_status": candidate.resume_status,
        "resume_file_name": candidate.resume_file_name,
        "resume_text_hash": hashlib.sha256(text.encode("utf-8")).hexdigest() if text else None,
        "resume_facts": list(candidate.resume_facts or []),
        "profile": dict(candidate.profile or {}),
        "apply_url": job.apply_url,
        "job_id": str(job.id),
        "job_title": job.title,
        "company_name": job.company_name,
        "snapshotted_at": datetime.now(timezone.utc).isoformat(),
    }


def prepare_answers(
    *,
    candidate: Candidate,
    job: Job,
    consent: AutonomousApplyConsent,
    schema: dict[str, Any],
) -> dict[str, Any]:
    """Map verified profile + consent instructions into answers with provenance."""
    answers: dict[str, Any] = {}
    provenance: dict[str, Any] = {}
    confidence: dict[str, float] = {}
    unresolved: list[str] = []
    needs_review: list[str] = []

    work = (consent.work_authorization_instructions or "").strip()
    answers["work_auth"] = work
    provenance["work_auth"] = {"source": "consent.work_authorization_instructions", "verified": True}
    confidence["work_auth"] = 1.0 if work else 0.0

    profile = candidate.profile or {}
    notice = str(profile.get("noticePeriod") or profile.get("notice") or "")
    if notice:
        answers["notice"] = notice
        provenance["notice"] = {"source": "profile.noticePeriod", "verified": True}
        confidence["notice"] = 0.9
    else:
        unresolved.append("notice")

    motivation = str(profile.get("motivationTemplate") or "")
    if consent.answer_generation_authorized and motivation:
        answers["motivation"] = motivation
        provenance["motivation"] = {"source": "profile.motivationTemplate", "verified": True}
        confidence["motivation"] = 0.8
    elif consent.answer_generation_authorized:
        # Deterministic short motivation from confirmed facts only — no invention.
        facts = [f for f in (candidate.resume_facts or []) if isinstance(f, dict) and f.get("confirmed")]
        bits = [str(f.get("value")) for f in facts[:3] if f.get("value")]
        if bits:
            answers["motivation"] = (
                f"I am interested in {job.title} at {job.company_name}. "
                f"Relevant experience: " + "; ".join(bits) + "."
            )
            provenance["motivation"] = {"source": "confirmed_facts_rephrase", "verified": True}
            confidence["motivation"] = 0.6
        else:
            unresolved.append("motivation")
            needs_review.append("motivation")
    else:
        unresolved.append("motivation")
        needs_review.append("answer_generation_not_authorized")

    for field in schema.get("fields", []):
        fid = str(field.get("id") or "")
        label = str(field.get("label") or fid).lower()
        # ponytail: form review keeps its original marker list; widening it holds more applications
        # for the candidate, which is a submission-behaviour change that needs a product decision.
        if any(m in label or m in fid.lower() for m in SENSITIVE_MARKERS):
            needs_review.append(fid or label)
            if field.get("required"):
                unresolved.append(fid)
            continue
        if fid in answers:
            continue
        if field.get("required") and fid not in ("first_name", "last_name", "email", "name", "resume"):
            if fid not in unresolved:
                unresolved.append(fid)

    return {
        "answers": answers,
        "provenance": provenance,
        "confidence": confidence,
        "unresolved": unresolved,
        "needs_review": sorted(set(needs_review)),
        "validation": {
            "ok": not needs_review and not [u for u in unresolved if u in ("work_auth",)],
        },
    }


def run_prepare(
    *,
    candidate: Candidate,
    job: Job,
    consent: AutonomousApplyConsent,
    schema: dict[str, Any],
) -> dict[str, Any]:
    snapshot = build_snapshot(candidate, job)
    prepared = prepare_answers(candidate=candidate, job=job, consent=consent, schema=schema)
    package: dict[str, Any] = {}
    try:
        result = run_workflow(
            "application.tailor",
            key=f"auto_tailor:{candidate.id}:{job.id}",
            input={
                "candidate": {
                    "id": str(candidate.id),
                    "first": candidate.first,
                    "last": candidate.last,
                    "country": candidate.country,
                },
                "job": {
                    "id": str(job.id),
                    "title": job.title,
                    "company_name": job.company_name,
                    "location": job.location,
                },
                "facts": [f for f in (candidate.resume_facts or []) if isinstance(f, dict) and f.get("confirmed")],
                "answers": prepared["answers"],
            },
        )
        package = result.model_dump()
    except Exception as exc:  # noqa: BLE001 — prepare can continue without cover letter
        package = {"error": "tailor_failed", "detail": str(exc)[:200]}

    return {
        "snapshot": snapshot,
        "prepared": prepared,
        "package": package,
    }
