"""Additive shadow ranker (rank-2.0) — does not modify match-1.0.

Lab-only discovery ordering experiments. Production sort keys remain match-1.0
fit_score unless product explicitly promotes rank-2.0.
"""

from __future__ import annotations

from datetime import datetime, timezone
from typing import Any

from app.models.job import Job
from app.modules.matching.engine import MATCH_ALGORITHM_VERSION, MatchExplanation

RANK_ALGORITHM_VERSION = "rank-2.0"

# Shadow-only weights (independent of match-1.0 W dict)
_SHADOW_W = {
    "skill_coverage": 0.55,
    "freshness": 0.30,
    "match_fit": 0.15,
}


def _freshness_component(job: Job) -> tuple[float | None, str]:
    fetched = job.fetched_at or job.published_at
    if fetched is None:
        return None, "unknown_fetch_time"
    if fetched.tzinfo is None:
        fetched = fetched.replace(tzinfo=timezone.utc)
    age_days = max(0.0, (datetime.now(timezone.utc) - fetched).total_seconds() / 86400)
    if age_days <= 7:
        return 1.0, f"fresh_{int(age_days)}d"
    if age_days <= 30:
        return 0.8, f"recent_{int(age_days)}d"
    if age_days <= 90:
        return 0.55, f"mature_{int(age_days)}d"
    return 0.35, f"stale_{int(age_days)}d"


def _skill_coverage_component(expl: MatchExplanation) -> tuple[float | None, str]:
    matched = len(expl.skills_matched or [])
    missing = len(expl.skills_missing or [])
    total = matched + missing
    if total == 0:
        return None, "no_required_skills_listed"
    ratio = matched / total
    return ratio, f"{matched}/{total}_required_skills"


def shadow_rank(job: Job, expl: MatchExplanation) -> dict[str, Any]:
    """Return a shadow score package; never mutates ``expl``."""
    assert expl.algorithm_version == MATCH_ALGORITHM_VERSION, (
        "rank-2.0 shadow must be computed from match-1.0 explanations only"
    )

    fresh_s, fresh_note = _freshness_component(job)
    skill_s, skill_note = _skill_coverage_component(expl)
    fit_s: float | None = None
    if expl.overall_score is not None:
        fit_s = max(0.0, min(1.0, expl.overall_score / 100.0))

    components: dict[str, Any] = {
        "skill_coverage": {"score": skill_s, "note": skill_note},
        "freshness": {"score": fresh_s, "note": fresh_note},
        "match_fit": {"score": fit_s, "note": "match-1.0 overall (read-only input)"},
    }

    available = [
        (key, val["score"])
        for key, val in components.items()
        if val["score"] is not None
    ]
    shadow_score: int | None = None
    limitations: list[str] = []
    if not available:
        limitations.append("Insufficient signal for shadow rank — not a rejection")
    else:
        w_sum = sum(_SHADOW_W[k] for k, _ in available)
        raw = sum(_SHADOW_W[k] * float(s) for k, s in available) / w_sum
        shadow_score = int(round(100 * raw))
        if skill_s is None:
            limitations.append("Skill coverage unknown — job may not list required skills")
        if fresh_s is None:
            limitations.append("Job freshness unknown — fetched_at missing")

    return {
        "algorithm_version": RANK_ALGORITHM_VERSION,
        "shadow_score": shadow_score,
        "shadow_weights": _SHADOW_W,
        "components": components,
        "limitations": limitations,
        "note": (
            "Shadow rank for lab evaluation only. fit_score and sort order use match-1.0 "
            f"({MATCH_ALGORITHM_VERSION}) unless product promotes rank-2.0."
        ),
        "match_algorithm_version": MATCH_ALGORITHM_VERSION,
        "match_overall_score": expl.overall_score,
    }