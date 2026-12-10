"""Transparent job–candidate matching engine (match-1.0).

Hard requirements vs preferences are separated. Missing candidate data yields
data_limitations — never an automatic “unqualified” judgment.
Protected characteristics are never used.
"""

from __future__ import annotations

import re

from dataclasses import asdict, dataclass, field
from datetime import datetime, timezone
from typing import Any

from hireasian_ingestion.enrichment import SKILL_ALIASES, canonical_skill

from app.models.job import Job
from app.modules.intelligence.profile import build_candidate_intelligence
from app.modules.profile.facts import PROTECTED_KEYS, scrubbed_profile_view

MATCH_ALGORITHM_VERSION = "match-1.0"

# Preference weights (renormalized over available dimensions)
W = {
    "required_skills": 0.28,
    "preferred_skills": 0.10,
    "experience": 0.16,
    "seniority": 0.10,
    "location": 0.14,
    "employment": 0.06,
    "salary": 0.08,
    "freshness": 0.08,
}


@dataclass
class DimensionResult:
    key: str
    label: str
    score: float | None  # 0..1 or None if insufficient data
    hard_fail: bool
    note: str
    available: bool


@dataclass
class MatchExplanation:
    algorithm_version: str
    overall_score: int | None
    dimensions: list[DimensionResult]
    skills_matched: list[str]
    skills_missing: list[str]
    experience_assessment: str
    location_assessment: str
    salary_assessment: str
    positive_signals: list[str]
    potential_concerns: list[str]
    data_limitations: list[str]
    hard_requirements_met: bool
    ranking_signals: dict[str, Any] = field(default_factory=dict)

    def to_dict(self) -> dict[str, Any]:
        d = asdict(self)
        return d


_STOP = frozenset("and the with for from into that this our your are was were has have of to in on at by".split())


def _tokens(text: str) -> set[str]:
    return {
        t
        for t in "".join(ch.lower() if ch.isalnum() else " " for ch in text).split()
        if len(t) > 2 and t not in _STOP
    }


def _skill_pattern(skill: str) -> re.Pattern[str]:
    """Whole-word phrase; words of 6+ letters match on their first 6 ("management" ~ "manager")."""
    parts = [re.escape(w[:6]) + r"\w*" if len(w) >= 6 else re.escape(w) for w in skill.lower().split()]
    return re.compile(r"(?<![\w+#.])" + r"\s+".join(parts) + r"(?![\w+#])", re.I)


def _has_evidence(skill: str, skills_text: str, resume_text: str) -> bool:
    # Any spelling counts: a resume saying "Golang" or "k8s" evidences "go" / "kubernetes".
    names = (skill, *SKILL_ALIASES.get(skill.lower(), ()))
    return any(_has_evidence_one(n, skills_text, resume_text) for n in names)


def _has_evidence_one(skill: str, skills_text: str, resume_text: str) -> bool:
    # ponytail: regex phrase match, not semantic; short tokens ("go", "ml") only count from
    # listed skills so "go-to-market" prose can't claim Go. Swap for embeddings if recall matters.
    if skill.lower() in skills_text.lower().split("\n"):
        return True
    pat = _skill_pattern(skill)
    return bool(pat.search(skills_text) or (len(skill) > 3 and pat.search(resume_text)))


def _norm_skills(values: list[Any]) -> list[str]:
    out: list[str] = []
    seen: set[str] = set()
    for v in values:
        s = str(v).strip()
        key = s.lower()
        if s and key not in seen:
            seen.add(key)
            out.append(s)
    return out


def _job_required_skills(job: Job) -> list[str]:
    if isinstance(job.skills, list) and job.skills:
        # Older rows list "go" and "golang" separately; fold them into one requirement.
        return _norm_skills([canonical_skill(str(v)) for v in job.skills])
    # Soft extract from title tokens only — not invented requirements
    return []


# Title words that say nothing about the kind of work.
_TITLE_NOISE = frozenset(
    "senior sr junior jr lead staff principal head chief of and the for to in at with ii iii iv "
    "intern internship associate remote hybrid onsite part time full contract temporary new "
    "present jan feb mar apr may jun jul aug sep oct nov dec m f d w x mwd mfd".split()
)
# Generic job nouns: they count, but at half weight ("Account Manager" is not a "Product Manager").
_TITLE_GENERIC = frozenset("manager management director officer specialist coordinator consultant".split())


def _title_tokens(text: str) -> set[str]:
    return {t for t in re.findall(r"[a-z]{2,}", (text or "").lower()) if t not in _TITLE_NOISE}


def role_overlap(job_title: str, candidate_titles: list[Any]) -> tuple[float, bool] | None:
    """(score 0..1, any core word shared) between a job title and the candidate's own titles.

    ponytail: word overlap, so synonyms ("Product Owner" vs "Product Manager") only half-match.
    Add a small synonym map if that shows up in real rankings.
    """
    job = _title_tokens(job_title)
    # "Acme | Product Manager, Sonic AI Engine · 2024" -> "Product Manager": the title, not company or product.
    cand = _title_tokens(" ".join(str(t).split("·")[0].split("|")[-1].split(",")[0] for t in candidate_titles))
    if not job or not cand:
        return None
    core, generic = job - _TITLE_GENERIC, job & _TITLE_GENERIC
    hit = len(core & cand) + 0.5 * len(generic & cand)
    return hit / (len(core) + 0.5 * len(generic)), bool(core & cand) or not core


def _seniority_bucket(text: str | None) -> str:
    t = (text or "").lower()
    if any(x in t for x in ("intern", "student", "graduate", "junior", "entry")):
        return "junior"
    if any(x in t for x in ("principal", "staff", "director", "head", "vp", "lead")):
        return "lead"
    if any(x in t for x in ("senior", "sr ", "sr.", "7+", "manager")):
        return "senior"
    if any(x in t for x in ("mid", "intermediate", "3+", "5+")):
        return "mid"
    return "unspecified"


_SENIORITY_RANK = {"junior": 1, "mid": 2, "senior": 3, "lead": 4, "unspecified": 2}


def match_job_to_candidate(
    job: Job,
    *,
    profile: dict[str, Any] | None,
    facts: list[Any] | None = None,
    resume_document: dict[str, Any] | None = None,
) -> MatchExplanation:
    view = scrubbed_profile_view(profile, facts)
    leaked = PROTECTED_KEYS & set(view.keys())
    if leaked:
        raise AssertionError(f"Protected attributes in ranking view: {sorted(leaked)}")

    intel = build_candidate_intelligence(
        profile=view,
        resume_facts=facts,
        resume_document=resume_document,
    )

    cand_skills = _norm_skills(intel.get("skill_names") or [])
    cand_skill_set = {s.lower() for s in cand_skills}
    required = _job_required_skills(job)
    preferred: list[str] = []  # reserved when job schema adds preferred_skills

    # Evidence comes from the candidate's own skills, titles and confirmed bullets.
    skills_text = "\n".join(cand_skills)
    resume_text = "\n".join(
        str(f.get("value") or "") for f in (facts or [])
        if isinstance(f, dict) and f.get("kind") in ("role", "experience", "summary", "skill", "project")
    ) + "\n" + "\n".join(str(r) for r in intel.get("roles") or [])
    skills_matched = [s for s in required if _has_evidence(s, skills_text, resume_text)]
    skills_missing = [s for s in required if s not in skills_matched]

    # Token overlap for soft skill signal when job has no structured skills
    job_blob = " ".join(
        filter(
            None,
            [
                job.title,
                job.company_name,
                job.location or "",
                job.description_text or "",
                " ".join(required),
            ],
        )
    )
    j_tokens = _tokens(job_blob)
    soft_overlap = sorted(_tokens(" ".join(cand_skills)) & j_tokens)

    data_limitations: list[str] = []
    positives: list[str] = []
    concerns: list[str] = []
    dims: list[DimensionResult] = []

    # --- Required skills (hard when structured skills exist and candidate listed skills) ---
    if required and cand_skills:
        ratio = len(skills_matched) / max(1, len(required))
        hard_fail = ratio == 0 and len(required) >= 3
        dims.append(
            DimensionResult(
                "required_skills",
                "Required skills",
                ratio,
                hard_fail,
                f"{len(skills_matched)}/{len(required)} structured skills overlap",
                True,
            )
        )
        if ratio >= 0.5:
            positives.append("Solid overlap with listed job skills")
        elif ratio < 0.34:
            concerns.append("Limited overlap with listed job skills")
    elif required and not cand_skills:
        data_limitations.append("Job lists skills but candidate skills are incomplete")
        dims.append(
            DimensionResult(
                "required_skills", "Required skills", None, False, "Candidate skills unknown", False
            )
        )
    elif not required and cand_skills:
        soft = min(1.0, len(soft_overlap) / max(3, min(len(cand_skills), 6)))
        dims.append(
            DimensionResult(
                "preferred_skills",
                "Skill keywords",
                soft,
                False,
                f"{len(soft_overlap)} keyword hits (job has no structured skills)",
                True,
            )
        )
        data_limitations.append("Job has no structured required-skills list")
        if soft >= 0.5:
            positives.append("Keyword skill overlap with the posting")
    else:
        data_limitations.append("Insufficient skill data on one or both sides")
        dims.append(
            DimensionResult(
                "required_skills", "Required skills", None, False, "Insufficient data", False
            )
        )

    # --- Role: is this the same kind of work as the candidate's own titles? ---
    # Not a weighted dimension: it only explains, and caps clearly different jobs below.
    role = role_overlap(job.title, intel.get("roles") or [])
    if role is not None:
        if role[0] >= 0.5:
            positives.append("Same kind of role as your past titles")
        elif not role[1]:
            concerns.append("Different kind of role from your past titles")

    if preferred and cand_skills:
        pref_hit = [s for s in preferred if s.lower() in cand_skill_set]
        dims.append(
            DimensionResult(
                "preferred_skills",
                "Preferred skills",
                len(pref_hit) / max(1, len(preferred)),
                False,
                f"{len(pref_hit)} preferred skills",
                True,
            )
        )

    # --- Experience / seniority ---
    job_sen = _seniority_bucket(job.seniority or job.title)
    cand_roles = intel.get("roles") or []
    # No stated seniority: read it from the most recent role title (listed first on a CV).
    cand_sen = _seniority_bucket(intel.get("seniority") or (str(cand_roles[0]) if cand_roles else None))
    cand_has_core = bool(cand_skills or cand_roles)
    # Do not infer candidate seniority from job title alone on sparse profiles
    seniority_scorable = bool(intel.get("seniority")) or (
        cand_has_core and (job.seniority or job_sen != "unspecified")
    )
    if seniority_scorable and (intel.get("seniority") or job.seniority or job_sen != "unspecified"):
        gap = abs(_SENIORITY_RANK[job_sen] - _SENIORITY_RANK[cand_sen])
        exp_s = 1.0 if gap == 0 else 0.7 if gap == 1 else 0.4
        hard = gap >= 3 and cand_sen != "unspecified" and job_sen != "unspecified"
        note = f"Candidate {cand_sen} vs role {job_sen}"
        dims.append(DimensionResult("seniority", "Seniority", exp_s, hard, note, True))
        dims.append(
            DimensionResult(
                "experience",
                "Experience",
                exp_s,
                False,
                note if intel.get("years_of_experience") is not None else "Seniority proxy only",
                True,
            )
        )
        if gap == 0:
            positives.append("Seniority aligns with the role")
        elif gap >= 2:
            concerns.append("Possible seniority mismatch")
        exp_assessment = note
    else:
        data_limitations.append("Seniority/experience not stated on profile or job")
        dims.append(
            DimensionResult("seniority", "Seniority", None, False, "Not stated", False)
        )
        dims.append(
            DimensionResult("experience", "Experience", None, False, "Not stated", False)
        )
        exp_assessment = "Insufficient data — not treated as a rejection"

    # --- Location / remote ---
    prefs_cities = [str(x).lower() for x in (intel.get("preferred_cities") or [])]
    prefs_countries = [str(x).upper() for x in (intel.get("preferred_countries") or [])]
    modes = {str(x).lower() for x in (intel.get("workplace_preferences") or [])}
    job_loc = (job.location or "").lower()
    job_cc = (job.country_code or "").upper()
    workplace = (job.workplace_type or "").lower()
    remote_scope = (job.remote_scope or "").lower()

    loc_score: float | None = None
    loc_note = "No location preference set — not penalized"
    if prefs_cities or prefs_countries or modes:
        hit = False
        if job_cc and job_cc in prefs_countries:
            hit = True
        if any(c and c in job_loc for c in prefs_cities):
            hit = True
        remote_ok = workplace == "remote" or "remote" in job_loc
        if remote_ok and any("remote" in m for m in modes):
            if remote_scope == "worldwide":
                hit = True
            elif remote_scope == "country_list":
                elig = job.eligible_countries if isinstance(job.eligible_countries, list) else []
                if elig:
                    eligible_set = {str(c).upper() for c in elig}
                    if prefs_countries and set(prefs_countries) & eligible_set:
                        hit = True
                    elif not prefs_countries:
                        loc_note = "Remote role with country limits; candidate countries unspecified"
                        data_limitations.append(loc_note)
                    else:
                        hit = False
                        concerns.append("Remote eligibility may not include preferred countries")
                else:
                    data_limitations.append("Remote role lists country scope but eligibility is missing")
            elif remote_scope in ("worldwide", ""):
                hit = True
            elif not remote_scope:
                hit = True
        loc_score = 1.0 if hit else 0.2
        loc_note = "Location/workplace preference match" if hit else "Partial location fit"
        if hit:
            positives.append("Location or remote preference aligns")
        elif prefs_cities or prefs_countries:
            concerns.append("Location preferences do not align with this role")
    else:
        data_limitations.append("No preferred locations/work modes on profile")
    dims.append(
        DimensionResult(
            "location",
            "Location",
            loc_score,
            False,
            loc_note,
            loc_score is not None,
        )
    )
    location_assessment = loc_note

    # --- Employment type ---
    emp_prefs = {str(x).lower().replace(" ", "_") for x in (intel.get("employment_preferences") or [])}
    job_emp = (job.employment_type or "").lower().replace(" ", "_")
    if emp_prefs and job_emp:
        emp_s = 1.0 if job_emp in emp_prefs or any(p in job_emp for p in emp_prefs) else 0.4
        dims.append(
            DimensionResult(
                "employment",
                "Employment type",
                emp_s,
                False,
                f"Job {job_emp} vs preferences",
                True,
            )
        )
    elif job_emp and not emp_prefs:
        data_limitations.append("Employment preference not set")
        dims.append(
            DimensionResult("employment", "Employment type", None, False, "Preference unset", False)
        )
    else:
        dims.append(
            DimensionResult("employment", "Employment type", None, False, "Not stated", False)
        )

    # --- Salary ---
    sal_exp = intel.get("salary_expectation") or {}
    sal_score: float | None = None
    sal_note = "Salary not scored (missing data)"
    if job.salary_min is None and job.salary_max is None:
        data_limitations.append("Job salary not disclosed")
        sal_note = "Job salary not disclosed"
    elif not sal_exp:
        data_limitations.append("Candidate salary expectation not set")
        sal_note = "Expectation unset — not penalized"
    else:
        cand_min = sal_exp.get("min")
        cand_max = sal_exp.get("max")
        try:
            cand_min_f = float(cand_min) if cand_min is not None else None
            cand_max_f = float(cand_max) if cand_max is not None else None
        except (TypeError, ValueError):
            cand_min_f = cand_max_f = None
        if cand_min_f is None and cand_max_f is None:
            sal_note = "Expectation is qualitative — not scored hard"
            data_limitations.append(sal_note)
        else:
            job_max = float(job.salary_max) if job.salary_max is not None else float(job.salary_min or 0)
            job_min = float(job.salary_min) if job.salary_min is not None else job_max
            # Compatible if ranges overlap
            c_lo = cand_min_f if cand_min_f is not None else cand_max_f or 0
            c_hi = cand_max_f if cand_max_f is not None else cand_min_f or c_lo
            overlap = not (job_max < c_lo or job_min > c_hi)
            sal_score = 1.0 if overlap else 0.35
            sal_note = "Salary ranges overlap" if overlap else "Salary ranges may not overlap"
            if overlap:
                positives.append("Salary band looks compatible")
            else:
                concerns.append("Salary expectation may not match disclosed range")
    dims.append(
        DimensionResult("salary", "Salary", sal_score, False, sal_note, sal_score is not None)
    )
    salary_assessment = sal_note

    # --- Freshness ---
    fetched = job.fetched_at or job.published_at
    if fetched is not None:
        if fetched.tzinfo is None:
            fetched = fetched.replace(tzinfo=timezone.utc)
        age_days = max(0.0, (datetime.now(timezone.utc) - fetched).total_seconds() / 86400)
        fresh = 1.0 if age_days <= 7 else 0.75 if age_days <= 30 else 0.5 if age_days <= 90 else 0.3
        dims.append(
            DimensionResult(
                "freshness", "Freshness", fresh, False, f"Posted/fetched ~{int(age_days)}d ago", True
            )
        )
    else:
        dims.append(
            DimensionResult("freshness", "Freshness", None, False, "Unknown fetch time", False)
        )

    hard_fail = any(d.hard_fail for d in dims)
    # Renormalize over available preference dimensions
    available = [d for d in dims if d.available and d.score is not None and d.key in W]
    # Freshness alone must not produce a high score for empty profiles
    candidate_side = {
        "required_skills",
        "preferred_skills",
        "experience",
        "seniority",
        "location",
        "employment",
        "salary",
    }
    has_candidate_signal = any(d.key in candidate_side for d in available)
    if not available or not has_candidate_signal:
        overall = None
        data_limitations.append(
            "Not enough profile/job signal to score — incomplete ≠ unqualified"
        )
        available = [d for d in available if d.key in candidate_side]  # for ranking_signals
    else:
        weight_sum = sum(W[d.key] for d in available)
        raw = sum(W[d.key] * float(d.score) for d in available) / weight_sum
        overall = int(round(100 * raw))
        if role is not None and not role[1]:
            overall = min(overall, 59)  # skill keywords alone can't make a different job a top match
        if hard_fail:
            overall = min(overall, 35)
            concerns.append("Hard requirement concern flagged — review carefully")
        loc_dim = next((d for d in dims if d.key == "location"), None)
        if (
            overall is not None
            and loc_dim is not None
            and loc_dim.available
            and loc_dim.score is not None
            and loc_dim.score < 0.5
            and (prefs_cities or prefs_countries or modes)
        ):
            overall = min(overall, 58)
        completeness = intel.get("completeness") or 0
        if overall is not None and completeness < 15 and not cand_skills and not cand_roles:
            overall = None
            data_limitations.append(
                "Profile too sparse to rank fairly — incomplete ≠ unqualified"
            )

    return MatchExplanation(
        algorithm_version=MATCH_ALGORITHM_VERSION,
        overall_score=overall,
        dimensions=dims,
        skills_matched=skills_matched or soft_overlap[:12],
        skills_missing=skills_missing,
        experience_assessment=exp_assessment,
        location_assessment=location_assessment,
        salary_assessment=salary_assessment,
        positive_signals=positives,
        potential_concerns=concerns,
        data_limitations=data_limitations,
        hard_requirements_met=not hard_fail,
        ranking_signals={
            "weights_used": {d.key: W[d.key] for d in available},
            "completeness": intel.get("completeness"),
            "job_id": str(job.id),
            "country_code": job.country_code,
            "workplace_type": job.workplace_type,
        },
    )
