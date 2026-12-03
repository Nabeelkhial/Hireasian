"""Pure Job-Specific Resume Intelligence analysis (rj-2.0.0)."""

from __future__ import annotations

from datetime import datetime, timezone
from typing import Any
from uuid import uuid4

from app.modules.job_specific_ri.coverage import application_readiness, compute_coverage
from app.modules.job_specific_ri.improvements import build_improvements
from app.modules.job_specific_ri.mapping import map_requirements_to_evidence
from app.modules.job_specific_ri.requirements import extract_job_requirements, job_description_fingerprint
from app.modules.job_specific_ri.versions import (
    COVERAGE_VERSION,
    ENGINE_VERSION,
    EVIDENCE_MAP_VERSION,
    REQUIREMENT_EXTRACTION_VERSION,
)
from app.modules.resume_intelligence_v2.analyze import facts_fingerprint
from app.modules.resume_intelligence_v2.evidence import build_skill_evidence


def analyze_job_resume(
    *,
    candidate_id: str,
    job: Any,
    facts: list[Any] | None,
    prior_skill_reviews: dict[str, str] | None = None,
    job_id: str | None = None,
) -> dict[str, Any]:
    """Deterministic: same inputs → same analytical content (ids/timestamps aside)."""
    facts_n = list(facts or [])
    fp = facts_fingerprint(facts_n)
    job_fp = job_description_fingerprint(job)

    evidence = build_skill_evidence(facts_n, candidate_key=candidate_id)
    reviews = prior_skill_reviews or {}
    for skill in evidence.get("skills") or []:
        decision = reviews.get(skill["skill_id"])
        if decision == "reject":
            skill["candidate_review"] = "rejected"
            skill["bucket"] = "rejected_by_candidate"
            skill["needs_review"] = False
        elif decision == "confirm":
            skill["candidate_review"] = "confirmed"
            skill["needs_review"] = False

    extracted = extract_job_requirements(job)
    mapped = map_requirements_to_evidence(extracted["requirements"], evidence, facts_n)
    coverage = compute_coverage(mapped)
    readiness = application_readiness(mapped)
    improvements = build_improvements(mapped)

    gaps = [
        {
            "requirement_id": r["requirement_id"],
            "display_name": r.get("display_name") or r.get("display_text"),
            "priority": r.get("priority"),
            "kind": r.get("kind"),
            "classification": (r.get("mapping") or {}).get("classification"),
            "explanation": (r.get("mapping") or {}).get("explanation"),
        }
        for r in mapped
        if (r.get("mapping") or {}).get("classification")
        in ("no_evidence_found", "ambiguous_or_conflicting", "partial_evidence", "explicitly_claimed")
        and r.get("priority") in ("mandatory", "preferred")
    ]

    strongest = []
    for r in mapped:
        cls = (r.get("mapping") or {}).get("classification")
        if cls in ("demonstrated_employment", "demonstrated_project"):
            strongest.append(
                {
                    "requirement_id": r["requirement_id"],
                    "display_name": r.get("display_name"),
                    "classification": cls,
                    "evidence": (r.get("mapping") or {}).get("candidate_evidence") or [],
                    "explanation": (r.get("mapping") or {}).get("explanation"),
                }
            )

    limitations = list(extracted.get("limitations") or [])
    limitations.append("JSRI does not replace match-1.0 marketplace ranking")
    limitations.append("JSRI is not Resume Quality and not a hiring prediction")

    now = datetime.now(timezone.utc).isoformat()
    jid = job_id
    if jid is None:
        jid = str(getattr(job, "id", None) or (job.get("id") if isinstance(job, dict) else "") or "")

    return {
        "snapshot_id": str(uuid4()),
        "job_analysis_version": ENGINE_VERSION,
        "engine_version": ENGINE_VERSION,
        "requirement_extraction_version": REQUIREMENT_EXTRACTION_VERSION,
        "evidence_map_version": EVIDENCE_MAP_VERSION,
        "coverage_version": COVERAGE_VERSION,
        "candidate_id": candidate_id,
        "job_id": jid,
        "created_at": now,
        "source_facts_revision": fp,
        "job_description_revision": job_fp,
        "skill_reviews": dict(reviews),
        "requirement_coverage": coverage,
        "requirements": mapped,
        "extraction": {
            "version": REQUIREMENT_EXTRACTION_VERSION,
            "counts": extracted.get("counts"),
            "limitations": extracted.get("limitations"),
        },
        "evidence_strength": {
            "strongest_supporting": strongest[:12],
            "note": "Strongest demonstrated evidence for this job's requirements",
        },
        "gaps": gaps[:40],
        "improvements": improvements,
        "application_readiness": readiness,
        "limitations": limitations,
        "overall_jsri_score": None,
    }
