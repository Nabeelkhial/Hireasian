from __future__ import annotations

from dataclasses import dataclass
from typing import Any

from app.models.job import Job

# Weights aligned with design handoff (candidate-facing simplification of five factors).
W_SKILLS = 0.35
W_EXPERIENCE = 0.25
W_SALARY = 0.15
W_INDUSTRY = 0.15
W_LOGISTICS = 0.10


@dataclass
class FitFactor:
    label: str
    note: str
    pct: int
    color: str


@dataclass
class FitResult:
    fit_score: int
    factors: list[FitFactor]


def _tokens(text: str) -> set[str]:
    return {t for t in "".join(ch.lower() if ch.isalnum() else " " for ch in text).split() if len(t) > 2}


def _profile_skills(profile: dict[str, Any]) -> set[str]:
    skills = profile.get("skills") or []
    roles = profile.get("roles") or []
    industries = profile.get("industries") or []
    return _tokens(" ".join([*skills, *roles, *industries]))


def _job_blob(job: Job) -> str:
    return " ".join(
        filter(
            None,
            [job.title, job.company_name, job.location or "", job.description_text or "", job.source],
        )
    )


def score_job_for_profile(job: Job, profile: dict[str, Any] | None) -> FitResult:
    """Compute explained fit. Never uses name/photo/age/gender/ethnicity/religion/nationality."""
    profile = profile or {}
    # Guard: strip any accidental protected keys if a client sent them
    safe = {
        k: v
        for k, v in profile.items()
        if k
        not in {
            "name",
            "photo",
            "age",
            "gender",
            "ethnicity",
            "religion",
            "nationality",
            "first",
            "last",
        }
    }

    p_skills = _profile_skills(safe)
    j_tokens = _tokens(_job_blob(job))
    if not p_skills:
        # Incomplete profile → honest zeroing with notes
        return FitResult(
            fit_score=0,
            factors=[
                FitFactor("Skills", "Pending profile", 0, "#DCD7CC"),
                FitFactor("Experience", "Pending profile", 0, "#DCD7CC"),
                FitFactor("Salary", "Pending profile", 0, "#DCD7CC"),
                FitFactor("Industry", "Pending profile", 0, "#DCD7CC"),
                FitFactor("Logistics", "Pending profile", 0, "#DCD7CC"),
            ],
        )

    overlap = p_skills & j_tokens
    skills_s = min(1.0, len(overlap) / max(3, min(len(p_skills), 6)))
    # Experience: keyword seniority heuristic vs title
    stage = str(safe.get("careerStage") or safe.get("seniority") or "").lower()
    title_l = job.title.lower()
    if "senior" in title_l or "lead" in title_l:
        exp_s = 1.0 if ("senior" in stage or "manager" in stage or "7+" in stage) else 0.55
        exp_note = "Seniority vs title"
    elif "intern" in title_l or "junior" in title_l:
        exp_s = 1.0 if ("student" in stage or "graduate" in stage or "junior" in stage) else 0.6
        exp_note = "Early-career fit"
    else:
        exp_s = 0.75
        exp_note = "Level overlap"

    locs = {str(x).lower() for x in (safe.get("locations") or [])}
    modes = {str(x).lower() for x in (safe.get("workModes") or [])}
    job_loc = (job.location or "").lower()
    loc_hit = any(l in job_loc for l in locs if l) or ("remote" in job_loc and any("remote" in m for m in modes))
    logistics_s = 1.0 if loc_hit or not locs else 0.4
    logistics_note = "Location/mode match" if loc_hit else "Partial logistics"

    industries = {str(x).lower() for x in (safe.get("industries") or [])} | {
        t for t in p_skills if t in {"fintech", "payments", "healthcare", "saas", "logistics"}
    }
    ind_hit = bool(industries & j_tokens)
    industry_s = 1.0 if ind_hit else 0.45
    industry_note = "Industry overlap" if ind_hit else "Weak industry signal"

    salary_s = 0.7  # private; neutral until amount stored
    salary_note = "Private / not scored hard"

    raw = (
        W_SKILLS * skills_s
        + W_EXPERIENCE * exp_s
        + W_SALARY * salary_s
        + W_INDUSTRY * industry_s
        + W_LOGISTICS * logistics_s
    )
    score = int(round(100 * raw))
    score = max(0, min(100, score))

    def bar(pct_f: float, ok: bool) -> tuple[int, str]:
        pct = int(round(100 * pct_f))
        return pct, ("#0F7A5C" if ok else "#B4432B")

    sk_pct, sk_c = bar(skills_s, skills_s >= 0.5)
    ex_pct, ex_c = bar(exp_s, exp_s >= 0.6)
    sa_pct, sa_c = bar(salary_s, True)
    in_pct, in_c = bar(industry_s, industry_s >= 0.5)
    lo_pct, lo_c = bar(logistics_s, logistics_s >= 0.5)

    return FitResult(
        fit_score=score,
        factors=[
            FitFactor("Skills", f"{len(overlap)} keyword hits", sk_pct, sk_c),
            FitFactor("Experience", exp_note, ex_pct, ex_c),
            FitFactor("Salary", salary_note, sa_pct, sa_c),
            FitFactor("Industry", industry_note, in_pct, in_c),
            FitFactor("Logistics", logistics_note, lo_pct, lo_c),
        ],
    )
