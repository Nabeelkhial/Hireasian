"""Build / clone resume documents for job-specific versions from master facts/document."""

from __future__ import annotations

import copy
from typing import Any

from app.modules.profile.facts import confirmed_facts


def facts_to_document(facts: list[Any] | None) -> dict[str, Any]:
    """Deterministic document from confirmed facts when resume_document is empty."""
    confirmed = confirmed_facts(facts or [])
    summary = ""
    experience: list[dict[str, Any]] = []
    education: list[dict[str, Any]] = []
    skills: list[str] = []
    projects: list[dict[str, Any]] = []
    current_role: dict[str, Any] | None = None

    for f in confirmed:
        kind = str(f.get("kind") or "")
        value = str(f.get("value") or "").strip()
        if not value:
            continue
        if kind == "summary" and not summary:
            summary = value
        elif kind in {"skill", "skills"}:
            # Split comma lists carefully — keep whole if short
            if "," in value and len(value) < 200:
                for part in value.split(","):
                    p = part.strip()
                    if p and p not in skills:
                        skills.append(p)
            elif value not in skills:
                skills.append(value)
        elif kind in {"role", "employer"}:
            if current_role and (current_role.get("bullets") or current_role.get("title")):
                experience.append(current_role)
            # Parse "Title — Company · dates" loosely
            title, company, dates = value, "", ""
            if " — " in value:
                title, rest = value.split(" — ", 1)
                if " · " in rest:
                    company, dates = rest.split(" · ", 1)
                else:
                    company = rest
            elif " · " in value:
                title, dates = value.split(" · ", 1)
            current_role = {
                "title": title.strip(),
                "company": company.strip(),
                "dates": dates.strip(),
                "bullets": [],
            }
        elif kind == "experience":
            if current_role is None:
                current_role = {"title": "", "company": "", "dates": "", "bullets": []}
            current_role.setdefault("bullets", []).append(value)
        elif kind in {"degree", "education"}:
            education.append({"degree": value, "school": "", "year": ""})
        elif kind == "project":
            projects.append({"name": value, "detail": "", "url": ""})

    if current_role and (current_role.get("bullets") or current_role.get("title")):
        experience.append(current_role)

    return {
        "summary": summary,
        "experience": experience,
        "education": education,
        "skills": skills,
        "projects": projects,
    }


def clone_master_document(candidate: Any) -> dict[str, Any]:
    doc = getattr(candidate, "resume_document", None) or {}
    if isinstance(doc, dict) and (
        doc.get("summary")
        or doc.get("experience")
        or doc.get("skills")
        or doc.get("education")
        or doc.get("projects")
    ):
        return copy.deepcopy(doc)
    return facts_to_document(getattr(candidate, "resume_facts", None) or [])
