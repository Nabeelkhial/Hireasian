"""Transparent requirement coverage indicators (coverage-1.0.0).

Not a hireability / match / employability score.
"""

from __future__ import annotations

from typing import Any

from app.modules.job_specific_ri.versions import COVERAGE_VERSION

_DEMONSTRATED = frozenset({"demonstrated_employment", "demonstrated_project"})
_CLAIMED = frozenset({"explicitly_claimed"})
_PARTIAL = frozenset({"partial_evidence", "supported_education", "supported_certification"})
_TRANSFER = frozenset({"transferable_evidence"})
_NONE = frozenset({"no_evidence_found", "ambiguous_or_conflicting"})


def _bucket(cls: str) -> str:
    if cls in _DEMONSTRATED:
        return "demonstrated"
    if cls in _CLAIMED:
        return "claimed"
    if cls in _PARTIAL:
        return "partial"
    if cls in _TRANSFER:
        return "transferable"
    return "not_evidenced"


def _fraction(n: int, d: int) -> float | None:
    if d <= 0:
        return None
    return round(n / d, 4)


def compute_coverage(mapped_requirements: list[dict[str, Any]]) -> dict[str, Any]:
    def summarise(items: list[dict[str, Any]]) -> dict[str, Any]:
        counts = {
            "demonstrated": 0,
            "claimed": 0,
            "partial": 0,
            "transferable": 0,
            "not_evidenced": 0,
            "ambiguous": 0,
        }
        for r in items:
            cls = (r.get("mapping") or {}).get("classification") or "no_evidence_found"
            if cls == "ambiguous_or_conflicting":
                counts["ambiguous"] += 1
            else:
                counts[_bucket(cls)] += 1
        total = len(items)
        return {
            "denominator": total,
            "counts": counts,
            "demonstrated_fraction": _fraction(counts["demonstrated"], total),
            "claimed_fraction": _fraction(counts["claimed"], total),
            "partial_fraction": _fraction(counts["partial"], total),
            "transferable_fraction": _fraction(counts["transferable"], total),
            "not_evidenced_fraction": _fraction(counts["not_evidenced"], total),
            "note": (
                "Fractions use this requirement set as denominator. "
                "Missing evidence is not proof of incompetence."
            ),
        }

    mandatory = [r for r in mapped_requirements if r.get("priority") == "mandatory"]
    preferred = [r for r in mapped_requirements if r.get("priority") == "preferred"]
    # Skill-only coverage for clearer skill signal
    mand_skills = [r for r in mandatory if r.get("kind") == "skill"]
    pref_skills = [r for r in preferred if r.get("kind") == "skill"]

    return {
        "version": COVERAGE_VERSION,
        "overall_jsri_score": None,  # intentionally never a single attractiveness score
        "mandatory": summarise(mandatory),
        "preferred": summarise(preferred),
        "mandatory_skills": summarise(mand_skills),
        "preferred_skills": summarise(pref_skills),
        "disclaimer": (
            "Coverage indicators explain evidence against this job's requirements. "
            "They are not match-1.0, Resume Quality, or a chance of being hired."
        ),
    }


def application_readiness(mapped_requirements: list[dict[str, Any]]) -> dict[str, Any]:
    """Evidence sufficiency for this job only — not a talent score."""
    mand_skills = [
        r for r in mapped_requirements if r.get("priority") == "mandatory" and r.get("kind") == "skill"
    ]
    if not mand_skills:
        return {
            "state": "unknown",
            "reasons": ["no_mandatory_skill_requirements"],
            "note": "Cannot assess evidence coverage without structured or section skill requirements",
        }

    dem = sum(
        1
        for r in mand_skills
        if (r.get("mapping") or {}).get("classification") in _DEMONSTRATED
    )
    claimed = sum(
        1
        for r in mand_skills
        if (r.get("mapping") or {}).get("classification") in _CLAIMED
    )
    none = sum(
        1
        for r in mand_skills
        if (r.get("mapping") or {}).get("classification") in _NONE
    )
    total = len(mand_skills)
    dem_frac = dem / total
    evidenced_frac = (dem + claimed) / total

    if dem_frac >= 0.5 or evidenced_frac >= 0.7:
        state = "enough_relevant_evidence"
        reasons = ["demonstrated_or_claimed_coverage_present"]
    elif evidenced_frac >= 0.3 or dem > 0:
        state = "needs_clarification"
        reasons = ["partial_coverage_clarify_existing_work"]
    else:
        state = "insufficient_evidence"
        reasons = ["few_or_no_evidenced_mandatory_skills"]

    if none == total:
        state = "insufficient_evidence"
        reasons = ["no_evidenced_mandatory_skills"]

    return {
        "state": state,
        "reasons": reasons,
        "mandatory_skills_total": total,
        "mandatory_skills_demonstrated": dem,
        "mandatory_skills_claimed": claimed,
        "note": (
            "Describes whether your resume shows relevant evidence for this posting. "
            "Does not guarantee interviews or hiring outcomes."
        ),
    }
