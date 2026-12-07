"""Lab seed skill catalogs — curated fixtures, not JD-extracted requirements.

Match-1.0 may use `job.skills` as structured requirements. Only apply these lists
to known seed jobs (stable UUID or exact title+company). Never invent skills for
an arbitrary ingested job that merely shares a title.
"""

from __future__ import annotations

from typing import Any
from uuid import UUID

# Provenance stamp stored on job.raw when seed skills are applied.
SKILLS_SOURCE_SEED = "seed_curated"
SKILLS_SOURCE_NOTE = "lab seed only; not JD-extracted"

STABLE_SEED_JOBS: dict[UUID, dict[str, Any]] = {
    UUID("aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa"): {
        "title": "Staff Backend Engineer",
        "company": "Orbit Labs",
        "skills": ["Python", "FastAPI", "SQL", "Redis", "APIs"],
    },
    UUID("bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb"): {
        "title": "Growth Product Manager",
        "company": "Lumen Health",
        "skills": [
            "Roadmaps",
            "Product metrics",
            "A/B testing",
            "SQL",
            "Figma",
            "Stakeholder",
            "Notion",
        ],
    },
    UUID("cccccccc-cccc-cccc-cccc-cccccccccccc"): {
        "title": "Senior Product Manager, Payments",
        "company": "Nova Fintech",
        "skills": ["Payments", "Python", "SQL", "Roadmaps", "Fintech"],
    },
}

# Exact (title, company_name) pairs for optional empty-skills repair of lab extras.
SEED_SKILLS_BY_TITLE_COMPANY: dict[tuple[str, str], list[str]] = {
    ("Platform Engineer", "Harbor Labs"): ["APIs", "FastAPI", "Python", "Redis"],
    ("Product Designer", "Bamboo Health"): ["Figma", "Healthcare", "Design"],
    ("Senior Product Manager, Payments", "Nova Fintech"): [
        "Payments",
        "Python",
        "SQL",
        "Roadmaps",
        "Fintech",
    ],
    ("Staff Backend Engineer", "Orbit Labs"): [
        "Python",
        "FastAPI",
        "SQL",
        "Redis",
        "APIs",
    ],
    ("Growth Product Manager", "Lumen Health"): [
        "Roadmaps",
        "Product metrics",
        "A/B testing",
        "SQL",
        "Figma",
        "Stakeholder",
        "Notion",
    ],
}


def seed_skills_raw_stamp(existing: dict[str, Any] | None = None) -> dict[str, Any]:
    raw = dict(existing or {})
    raw["seed"] = True
    raw["skills_source"] = SKILLS_SOURCE_SEED
    raw["skills_source_note"] = SKILLS_SOURCE_NOTE
    return raw


def resolve_seed_skills(
    *,
    job_id: UUID | None,
    title: str | None,
    company_name: str | None,
    current_skills: list[Any] | None,
) -> list[str] | None:
    """Return curated skills only for known seed identities when skills are empty.

    Returns None when the job must keep its skills (already set) or is not a seed.
    """
    if isinstance(current_skills, list) and current_skills:
        return None
    if job_id is not None and job_id in STABLE_SEED_JOBS:
        return list(STABLE_SEED_JOBS[job_id]["skills"])
    key = ((title or "").strip(), (company_name or "").strip())
    if key in SEED_SKILLS_BY_TITLE_COMPANY:
        return list(SEED_SKILLS_BY_TITLE_COMPANY[key])
    return None


def title_only_skill_backfill_allowed() -> bool:
    """Policy flag — title-only backfill without company match is forbidden."""
    return False
