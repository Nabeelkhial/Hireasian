"""Orchestrate deterministic Resume Intelligence V2 analysis → snapshot payload."""

from __future__ import annotations

import hashlib
import json
from datetime import datetime, timezone
from typing import Any
from uuid import uuid4

from app.modules.profile.facts import PROTECTED_KEYS, normalize_facts
from app.modules.resume_intelligence_v2.chronology import analyze_chronology
from app.modules.resume_intelligence_v2.evidence import build_skill_evidence
from app.modules.resume_intelligence_v2.quality import score_resume_quality
from app.modules.resume_intelligence_v2.taxonomy import taxonomy_meta
from app.modules.resume_intelligence_v2.versions import (
    CHRONO_VERSION,
    ENGINE_VERSION,
    EVIDENCE_VERSION,
    PARSER_COMPAT,
    RULESET_VERSION,
    TAXONOMY_PACK_VERSION,
)


def facts_fingerprint(facts: list[Any]) -> str:
    normalized = normalize_facts(facts)
    # Stable JSON — exclude protected contact noise from hash inputs used for scoring identity
    scrubbed = []
    for f in normalized:
        if str(f.get("kind")).lower() == "contact":
            continue
        scrubbed.append(
            {
                "kind": f.get("kind"),
                "value": f.get("value"),
                "source": f.get("source"),
                "confirmed": f.get("confirmed"),
                "evidence": f.get("evidence"),
            }
        )
    blob = json.dumps(scrubbed, sort_keys=True, ensure_ascii=False)
    return "sha256:" + hashlib.sha256(blob.encode("utf-8")).hexdigest()


def analyze_resume_intelligence(
    *,
    candidate_id: str,
    facts: list[Any],
    resume_text: str | None = None,
    resume_status: str | None = None,
    prior_skill_reviews: dict[str, str] | None = None,
) -> dict[str, Any]:
    """Pure function: same inputs → same outputs (aside from snapshot_id/created_at)."""
    facts_n = normalize_facts(facts)
    fp = facts_fingerprint(facts_n)
    chrono = analyze_chronology(facts_n)
    evidence = build_skill_evidence(facts_n, candidate_key=candidate_id)

    # Apply prior candidate skill reviews without mutating facts
    reviews = prior_skill_reviews or {}
    for skill in evidence.get("skills") or []:
        decision = reviews.get(skill["skill_id"])
        if decision == "reject":
            skill["candidate_review"] = "rejected"
            skill["bucket"] = "rejected_by_candidate"
        elif decision == "confirm":
            skill["candidate_review"] = "confirmed"
            skill["needs_review"] = False
            for e in skill.get("evidence") or []:
                e["candidate_confirmation"] = "confirmed"
                if e.get("classification") == "explicitly_claimed":
                    # still claimed unless demonstrated edges exist
                    pass

    quality = score_resume_quality(
        facts=facts_n, evidence_result=evidence, chronology=chrono, resume_text=resume_text
    )

    from app.services.resume_parse import layout_limitations_from_text

    parser_limitations = layout_limitations_from_text(resume_text or "")

    now = datetime.now(timezone.utc).isoformat()
    snapshot_id = str(uuid4())

    review_items = []
    for s in evidence.get("skills") or []:
        if s.get("candidate_review") in ("confirmed", "rejected"):
            continue
        if s.get("bucket") == "rejected_by_candidate":
            continue
        if s.get("needs_review") or s.get("bucket") == "claimed":
            review_items.append(
                {
                    "type": "skill",
                    "skill_id": s["skill_id"],
                    "display_name": s["display_name"],
                    "bucket": s["bucket"],
                    "reason": "Claimed or low-confidence mapping — confirm or remove",
                }
            )
    for inf in evidence.get("inferred_transferable") or []:
        review_items.append(
            {
                "type": "transferable",
                "skill_id": inf["skill_id"],
                "display_name": inf["display_name"],
                "bucket": "transferable_inferred",
                "reason": inf.get("note") or "Inferred only — not demonstrated",
            }
        )

    return {
        "snapshot_id": snapshot_id,
        "candidate_id": candidate_id,
        "status": "complete",
        "created_at": now,
        "engine_version": ENGINE_VERSION,
        "ruleset_version": RULESET_VERSION,
        "evidence_version": EVIDENCE_VERSION,
        "chrono_version": CHRONO_VERSION,
        "taxonomy_pack_version": TAXONOMY_PACK_VERSION,
        "parser_compat": PARSER_COMPAT,
        "parser_limitations": parser_limitations,
        "source_facts_revision": fp,
        "resume_status": resume_status,
        "taxonomy": taxonomy_meta(),
        "chronology": chrono,
        "skills": evidence,
        "resume_quality": quality,
        "items_needing_review": review_items[:40],
        "completeness_intel_1_0_note": (
            "intel-1.0 completeness is a separate preference/fill metric and is not Resume Quality"
        ),
        "protected_keys_excluded": sorted(PROTECTED_KEYS),
        "known_defects": [
            {
                "id": "match_1_0_missing_salary_renormalisation",
                "note": "match-1.0 may score high when salary missing — out of scope for RI v2 Step 3",
            }
        ],
    }


def deterministic_core_without_ids(result: dict[str, Any]) -> dict[str, Any]:
    """Strip volatile ids/timestamps for reproducibility asserts."""
    skip = {"snapshot_id", "created_at"}
    return {k: v for k, v in result.items() if k not in skip}
