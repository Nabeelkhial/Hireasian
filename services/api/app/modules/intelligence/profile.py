"""Normalized candidate intelligence — never invents credentials or sensitive attrs."""

from __future__ import annotations

from datetime import datetime, timezone
from typing import Any

from app.modules.profile.facts import PROTECTED_KEYS, confirmed_facts, normalize_facts

INTELLIGENCE_VERSION = "intel-1.0"

_COMPLETENESS_FIELDS = (
    ("roles", 15),
    ("skills", 20),
    ("experience_years", 10),
    ("education", 10),
    ("seniority", 8),
    ("preferred_countries", 8),
    ("workplace_preferences", 8),
    ("employment_preferences", 5),
    ("salary_expectation", 8),
    ("career_objectives", 8),
)


def _years_from_stage(stage: str) -> float | None:
    s = stage.lower()
    if "7+" in s or "10+" in s or "lead" in s or "director" in s:
        return 8.0
    if "5" in s or "mid" in s or "senior" in s:
        return 5.0
    if "3" in s or "2-4" in s:
        return 3.0
    if "junior" in s or "graduate" in s or "entry" in s or "student" in s:
        return 1.0
    return None


def _skill_confidence(source: str, confirmed: bool) -> int:
    if not confirmed:
        return 20
    if source == "user_entered":
        return 95
    if source == "resume":
        return 85
    if source == "linkedin_import":
        return 75
    if source == "ai_guessed":
        return 35
    return 50


def profile_completeness(intel: dict[str, Any]) -> int:
    score = 0
    for key, weight in _COMPLETENESS_FIELDS:
        val = intel.get(key)
        if val is None or val == "" or val == [] or val == {}:
            continue
        score += weight
    return min(100, score)


def build_candidate_intelligence(
    *,
    profile: dict[str, Any] | None,
    resume_facts: list[Any] | None = None,
    resume_document: dict[str, Any] | None = None,
    resume_status: str | None = None,
    country: str | None = None,
    updated_at: datetime | None = None,
) -> dict[str, Any]:
    """Build a normalized, scrubbed intelligence snapshot for matching and assistant."""
    profile = {k: v for k, v in dict(profile or {}).items() if k not in PROTECTED_KEYS}
    facts = normalize_facts(resume_facts or [])
    confirmed = confirmed_facts(facts)
    doc = resume_document or {}

    roles: list[str] = []
    for r in profile.get("roles") or []:
        if str(r).strip() and str(r).strip() not in roles:
            roles.append(str(r).strip())
    for f in confirmed:
        if f["kind"] in {"role", "roles"} and f["value"] not in roles:
            roles.append(f["value"])
    for exp in doc.get("experience") or []:
        if isinstance(exp, dict):
            title = str(exp.get("title") or "").strip()
            company = str(exp.get("company") or "").strip()
            label = " · ".join(p for p in [title, company] if p)
            if label and label not in roles:
                roles.append(label)

    skills: list[dict[str, Any]] = []
    seen_skills: set[str] = set()
    for s in profile.get("skills") or []:
        key = str(s).strip().lower()
        if key and key not in seen_skills:
            seen_skills.add(key)
            skills.append(
                {
                    "name": str(s).strip(),
                    "confidence": 90,
                    "provenance": "profile",
                    "confirmed": True,
                }
            )
    for f in facts:
        if f["kind"] not in {"skill", "skills"}:
            continue
        key = f["value"].strip().lower()
        if not key or key in seen_skills:
            continue
        seen_skills.add(key)
        skills.append(
            {
                "name": f["value"].strip(),
                "confidence": _skill_confidence(str(f.get("source") or ""), bool(f.get("confirmed"))),
                "provenance": f.get("source") or "resume",
                "confirmed": bool(f.get("confirmed")),
            }
        )
    for s in doc.get("skills") or []:
        name = str(s).strip() if not isinstance(s, dict) else str(s.get("name") or "").strip()
        key = name.lower()
        if name and key not in seen_skills:
            seen_skills.add(key)
            skills.append(
                {"name": name, "confidence": 88, "provenance": "resume_document", "confirmed": True}
            )

    education: list[str] = []
    for f in confirmed:
        if f["kind"] in {"degree", "education"} and f["value"] not in education:
            education.append(f["value"])
    for ed in doc.get("education") or []:
        if isinstance(ed, dict):
            label = " · ".join(
                str(ed.get(k) or "").strip() for k in ("degree", "school", "dates") if ed.get(k)
            )
            if label and label not in education:
                education.append(label)
        elif str(ed).strip():
            education.append(str(ed).strip())

    certifications: list[str] = []
    for f in confirmed:
        if f["kind"] in {"certification", "cert", "certificate"} and f["value"] not in certifications:
            certifications.append(f["value"])

    projects: list[str] = []
    for f in confirmed:
        if f["kind"] == "project" and f["value"] not in projects:
            projects.append(f["value"])
    for p in doc.get("projects") or []:
        if isinstance(p, dict):
            name = str(p.get("name") or p.get("title") or "").strip()
            if name and name not in projects:
                projects.append(name)
        elif str(p).strip():
            projects.append(str(p).strip())

    languages: list[str] = []
    for lang in profile.get("spokenLanguages") or []:
        if str(lang).strip():
            languages.append(str(lang).strip())
    for f in confirmed:
        if f["kind"] in {"language", "languages"} and f["value"] not in languages:
            languages.append(f["value"])

    seniority = str(profile.get("seniority") or profile.get("careerStage") or "").strip() or None
    experience_years = _years_from_stage(seniority or "")
    # Never invent years from blank data
    if experience_years is None and profile.get("years_experience") is not None:
        try:
            experience_years = float(profile["years_experience"])
        except (TypeError, ValueError):
            experience_years = None

    preferred_locations = [str(x).strip() for x in (profile.get("locations") or []) if str(x).strip()]
    preferred_countries = [
        str(x).strip().upper()
        for x in (profile.get("preferred_countries") or profile.get("countries") or [])
        if str(x).strip()
    ]
    # Derive loose country hints from location chips without inventing ISO codes
    workplace_preferences = [
        str(x).strip().lower() for x in (profile.get("workModes") or []) if str(x).strip()
    ]
    employment_preferences = [
        str(x).strip().lower()
        for x in (profile.get("employmentTypes") or profile.get("employment_preferences") or [])
        if str(x).strip()
    ]
    industries = [str(x).strip() for x in (profile.get("industries") or []) if str(x).strip()]

    salary_band = profile.get("salaryBand") or profile.get("salary_expectation")
    salary_expectation = None
    if isinstance(salary_band, dict):
        salary_expectation = {
            "min": salary_band.get("min"),
            "max": salary_band.get("max"),
            "currency": salary_band.get("currency"),
            "raw": salary_band.get("label") or salary_band.get("raw"),
        }
    elif isinstance(salary_band, str) and salary_band.strip():
        salary_expectation = {"raw": salary_band.strip()}

    # Work authorization only when explicitly provided (never inferred)
    work_auth = profile.get("work_authorization") or profile.get("workAuthorization")
    if work_auth is not None and not isinstance(work_auth, (str, list, dict)):
        work_auth = None

    career_objectives = str(
        profile.get("nextGoal") or profile.get("career_objectives") or profile.get("summary") or ""
    ).strip() or None

    extraction_provenance = {
        "profile_keys": sorted(k for k in profile.keys() if not k.startswith("_")),
        "confirmed_fact_count": len(confirmed),
        "unconfirmed_fact_count": max(0, len(facts) - len(confirmed)),
        "resume_status": resume_status or "unknown",
        "has_resume_document": bool(doc),
        "candidate_country_field": bool(country),
    }

    intel: dict[str, Any] = {
        "version": INTELLIGENCE_VERSION,
        "roles": roles[:30],
        "previous_roles": roles[1:20],
        "current_role": roles[0] if roles else None,
        "years_of_experience": experience_years,
        "skills": skills[:60],
        "skill_names": [s["name"] for s in skills if s.get("confirmed")][:40],
        "education": education[:20],
        "certifications": certifications[:20],
        "projects": projects[:20],
        "languages": languages[:20],
        "industries": industries[:20],
        "seniority": seniority,
        "preferred_countries": preferred_countries[:20],
        "preferred_cities": preferred_locations[:20],
        "workplace_preferences": workplace_preferences[:10],
        "employment_preferences": employment_preferences[:10],
        "salary_expectation": salary_expectation,
        "work_authorization": work_auth,  # explicit only; matching must not invent
        "career_objectives": career_objectives,
        "looking_status": profile.get("lookingStatus"),
        "notice_period": profile.get("noticePeriod"),
        "extraction_provenance": extraction_provenance,
        "last_updated": (updated_at or datetime.now(timezone.utc)).isoformat(),
    }
    intel["completeness"] = profile_completeness(intel)
    # Mirror aliases expected by completeness weights
    intel["experience_years"] = experience_years
    return intel
