"""Explainable pathway readiness — no universal employability score."""

from __future__ import annotations

from typing import Any

from app.modules.career_potential.versions import READINESS_VERSION


def assess_pathway_readiness(
    *,
    requirement_map: dict[str, Any],
    profile: dict[str, Any],
    occupation: dict[str, Any],
) -> dict[str, Any]:
    mand = requirement_map.get("mandatory") or []
    pref = requirement_map.get("preferred") or []

    def counts(rows: list[dict[str, Any]]) -> dict[str, int]:
        c = {
            "demonstrated": 0,
            "claimed": 0,
            "partially_evidenced": 0,
            "transferable": 0,
            "not_evidenced": 0,
            "unknown": 0,
        }
        for r in rows:
            st = r.get("status") or "unknown"
            if st not in c:
                c["unknown"] += 1
            else:
                c[st] += 1
        return c

    m_counts = counts(mand)
    p_counts = counts(pref)
    m_den = len(mand) or 0
    p_den = len(pref) or 0

    def frac(n: int, d: int) -> float | None:
        if d == 0:
            return None
        return round(n / d, 4)

    # State machine — transparent, not a hire score
    missing_m = [r for r in mand if r["status"] == "not_evidenced"]
    claimed_only_m = [r for r in mand if r["status"] == "claimed"]
    demo_m = m_counts["demonstrated"]

    seniority = profile.get("seniority_evidence") or {}
    leadership = profile.get("management_leadership_evidence") or {}

    blockers: list[str] = []
    if occupation.get("needs_seniority_evidence") and seniority.get("title_alone_insufficient"):
        blockers.append(
            "Target suggests senior scope, but leadership/ownership evidence is thin — title words alone are insufficient."
        )
    if occupation.get("needs_leadership_evidence") and not leadership.get("present"):
        blockers.append(
            "Target suggests people leadership, but management verbs are not evidenced in your facts."
        )

    if m_den == 0 and not blockers:
        state = "exploratory"
        summary = "Few structured mandatory skills for this occupation in the native pack — treat as exploratory."
    elif demo_m >= max(1, m_den - 1) and not missing_m and not blockers:
        state = "strong_evidence_overlap"
        summary = "Most mandatory requirements show demonstrated evidence. Not a job offer or promotion guarantee."
    elif not missing_m and claimed_only_m and not blockers:
        state = "claimed_overlap"
        summary = "Mandatory items appear as claimed or partial evidence — strengthen demonstration before relying on this path."
    elif len(missing_m) <= 1 and (demo_m + m_counts["transferable"] + m_counts["claimed"]) >= 1:
        state = "partial_overlap"
        summary = "Some mandatory requirements are evidenced; gaps remain. Suitability is possible without every keyword."
    else:
        state = "early_stage"
        summary = "Limited evidenced overlap with mandatory requirements. Development actions may help — outcomes are not promised."

    if blockers and state in ("strong_evidence_overlap", "claimed_overlap"):
        state = "partial_overlap"
        summary = "Evidence overlap exists, but seniority/leadership caveats apply."

    return {
        "readiness_version": READINESS_VERSION,
        "overall_employability_score": None,
        "state": state,
        "summary": summary,
        "mandatory": {
            "denominator": m_den,
            "counts": m_counts,
            "demonstrated_fraction": frac(m_counts["demonstrated"], m_den),
            "claimed_fraction": frac(m_counts["claimed"], m_den),
            "not_evidenced_fraction": frac(m_counts["not_evidenced"], m_den),
            "missing": [
                {"skill_id": r["skill_id"], "display_name": r["display_name"]} for r in missing_m
            ],
        },
        "preferred": {
            "denominator": p_den,
            "counts": p_counts,
            "demonstrated_fraction": frac(p_counts["demonstrated"], p_den),
            "claimed_fraction": frac(p_counts["claimed"], p_den),
        },
        "confidence": {
            "level": (
                "higher"
                if state == "strong_evidence_overlap"
                else ("moderate" if state in ("claimed_overlap", "partial_overlap") else "lower")
            ),
            "uncertainty_notes": [
                "Resume keywords are incomplete signals of capability.",
                "Missing evidence ≠ inability.",
                "Readiness is not a prediction of hiring, promotion, or salary.",
            ],
        },
        "blockers": blockers,
        "disclaimer": (
            "This readiness indicator explains evidence overlap for a pathway. "
            "It is not a universal employability score and never guarantees employment or advancement."
        ),
    }
