from __future__ import annotations

from typing import Any

from app.models.job import Job
from app.modules.matching.engine import MatchExplanation, match_job_to_candidate
from app.modules.profile.facts import PROTECTED_KEYS, scrubbed_profile_view
from app.services.fit import FitFactor, FitResult


def assert_no_protected_attrs(view: dict[str, Any]) -> None:
    leaked = PROTECTED_KEYS & set(view.keys())
    if leaked:
        raise AssertionError(f"Protected attributes in ranking view: {sorted(leaked)}")


def _factor_color(score: float | None, ok_threshold: float = 0.5) -> str:
    if score is None:
        return "#DCD7CC"
    return "#0F7A5C" if score >= ok_threshold else "#B4432B"


def explanation_to_fit(expl: MatchExplanation) -> FitResult:
    """Map rich match explanation to legacy 5-bar FitResult for mobile cards."""
    by_key = {d.key: d for d in expl.dimensions}

    def bar(key: str, label: str, fallback_note: str) -> FitFactor:
        d = by_key.get(key)
        if d is None or not d.available or d.score is None:
            return FitFactor(label, fallback_note, 0, "#DCD7CC")
        return FitFactor(
            label,
            d.note,
            int(round(100 * d.score)),
            _factor_color(d.score),
        )

    # Prefer required_skills, else preferred_skills keyword dim
    skills_dim = by_key.get("required_skills") or by_key.get("preferred_skills")
    if skills_dim and skills_dim.available and skills_dim.score is not None:
        skills_f = FitFactor(
            "Skills",
            skills_dim.note,
            int(round(100 * skills_dim.score)),
            _factor_color(skills_dim.score),
        )
    else:
        skills_f = FitFactor("Skills", "Insufficient skill data", 0, "#DCD7CC")

    factors = [
        skills_f,
        bar("experience", "Experience", "Pending experience data"),
        bar("salary", "Salary", "Not scored / private"),
        bar("seniority", "Industry", expl.experience_assessment[:80] or "Pending"),
        bar("location", "Logistics", "Pending location prefs"),
    ]
    # Keep 5 factors; map industry-ish via seniority note already — add industry via location swap
    # Replace 4th with a synthetic industry signal from positives if needed
    industry_note = next(
        (p for p in expl.positive_signals if "skill" in p.lower() or "overlap" in p.lower()),
        "Industry signal limited",
    )
    ind_score = 0.7 if expl.positive_signals else 0.45
    if any("Insufficient" in x or "incomplete" in x.lower() for x in expl.data_limitations):
        ind_pct, ind_c = 0, "#DCD7CC"
        industry_note = "Limited industry data"
    else:
        ind_pct, ind_c = int(round(100 * ind_score)), _factor_color(ind_score)
    factors[3] = FitFactor("Industry", industry_note[:80], ind_pct, ind_c)

    score = expl.overall_score
    if score is None:
        # Incomplete ≠ unqualified: return neutral-low display score with grey factors
        return FitResult(fit_score=0, factors=factors)
    return FitResult(fit_score=score, factors=factors)


def score_for_candidate(
    job: Job,
    *,
    profile: dict[str, Any] | None,
    facts: list[Any] | None = None,
    resume_document: dict[str, Any] | None = None,
) -> FitResult:
    view = scrubbed_profile_view(profile, facts)
    assert_no_protected_attrs(view)
    expl = match_job_to_candidate(
        job, profile=profile, facts=facts, resume_document=resume_document
    )
    return explanation_to_fit(expl)


def explain_for_candidate(
    job: Job,
    *,
    profile: dict[str, Any] | None,
    facts: list[Any] | None = None,
    resume_document: dict[str, Any] | None = None,
) -> MatchExplanation:
    view = scrubbed_profile_view(profile, facts)
    assert_no_protected_attrs(view)
    return match_job_to_candidate(
        job, profile=profile, facts=facts, resume_document=resume_document
    )
