from __future__ import annotations

from typing import Any

from app.modules.profile.facts import confirmed_facts, normalize_facts

READY_STATUSES = frozenset({"ready"})
CORE_KINDS = frozenset({"role", "experience", "skill", "skills", "degree", "education", "summary"})


def candidate_has_ready_resume(candidate: Any) -> bool:
    return str(getattr(candidate, "resume_status", "") or "") == "ready"


def has_enough_confirmed_facts(facts: list[Any]) -> bool:
    """Ready when at least one experience/role and one skill (or summary) are confirmed."""
    confirmed = confirmed_facts(facts)
    kinds = {f.get("kind") for f in confirmed}
    has_exp = bool(kinds & {"role", "experience", "employer"})
    has_skill_or_summary = bool(kinds & {"skill", "skills", "summary", "degree", "education"})
    return has_exp and has_skill_or_summary


def document_to_facts(document: dict[str, Any], *, source: str = "user_entered") -> list[dict[str, Any]]:
    facts: list[dict[str, Any]] = []
    summary = str(document.get("summary") or "").strip()
    if summary:
        facts.append(
            {
                "kind": "summary",
                "value": summary,
                "source": source,
                "confirmed": True,
                "evidence": "template:summary",
            }
        )
    for exp in document.get("experience") or []:
        if not isinstance(exp, dict):
            continue
        title = str(exp.get("title") or "").strip()
        company = str(exp.get("company") or "").strip()
        dates = str(exp.get("dates") or "").strip()
        bullets = exp.get("bullets") or []
        line = " · ".join(p for p in [title, company, dates] if p)
        if line:
            facts.append(
                {
                    "kind": "role",
                    "value": line,
                    "source": source,
                    "confirmed": True,
                    "evidence": "template:experience",
                }
            )
        for b in bullets:
            text = str(b).strip()
            if text:
                facts.append(
                    {
                        "kind": "experience",
                        "value": text,
                        "source": source,
                        "confirmed": True,
                        "evidence": f"template:bullet:{title or company}",
                    }
                )
    for edu in document.get("education") or []:
        if not isinstance(edu, dict):
            continue
        school = str(edu.get("school") or "").strip()
        degree = str(edu.get("degree") or "").strip()
        year = str(edu.get("year") or "").strip()
        line = " · ".join(p for p in [degree, school, year] if p)
        if line:
            facts.append(
                {
                    "kind": "degree",
                    "value": line,
                    "source": source,
                    "confirmed": True,
                    "evidence": "template:education",
                }
            )
    for skill in document.get("skills") or []:
        text = str(skill).strip()
        if text:
            facts.append(
                {
                    "kind": "skill",
                    "value": text,
                    "source": source,
                    "confirmed": True,
                    "evidence": "template:skills",
                }
            )
    for proj in document.get("projects") or []:
        if not isinstance(proj, dict):
            continue
        name = str(proj.get("name") or "").strip()
        detail = str(proj.get("detail") or "").strip()
        url = str(proj.get("url") or "").strip()
        line = " · ".join(p for p in [name, detail, url] if p)
        if line:
            facts.append(
                {
                    "kind": "project",
                    "value": line,
                    "source": source,
                    "confirmed": True,
                    "evidence": "template:projects",
                }
            )
    return normalize_facts(facts)
