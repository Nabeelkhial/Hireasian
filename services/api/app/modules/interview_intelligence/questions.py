"""Job-grounded interview questions (5–8) from skills + deterministic templates."""

from __future__ import annotations

import hashlib
import re
from typing import Any

from app.modules.interview_intelligence.versions import QUESTION_RULESET_VERSION

_MIN_Q = 5
_MAX_Q = 8

_BEHAVIORAL_TEMPLATES = [
    "Tell me about a time you used {skill} under a tight deadline. What was the outcome?",
    "Describe a challenging project where {skill} was central. What did you learn?",
    "Walk me through how you improved a process using {skill}.",
    "Give an example of collaborating with others while applying {skill}.",
    "Tell me about a mistake or setback involving {skill}. How did you recover?",
]

_ROLE_TEMPLATES = [
    "Why are you interested in this {title} role at {company}?",
    "How does your background prepare you for {title} responsibilities here?",
    "What would you focus on in your first 90 days as {title}?",
]

_SITUATIONAL_TEMPLATES = [
    "This role lists {skill}. How would you approach that on day one?",
    "How do you stay current with {skill} in a fast-moving team?",
]


def _stable_order(key: str, items: list[str]) -> list[str]:
    ranked = sorted(items, key=lambda s: hashlib.sha256(f"{key}:{s}".encode()).hexdigest())
    return ranked


def _job_skills(job: Any) -> list[str]:
    raw = list(getattr(job, "skills", None) or []) + list(getattr(job, "preferred_skills", None) or [])
    skills: list[str] = []
    seen: set[str] = set()
    for item in raw:
        if isinstance(item, dict):
            name = str(item.get("name") or item.get("skill") or item.get("value") or "").strip()
        else:
            name = str(item).strip()
        if not name or len(name) < 2:
            continue
        key = name.lower()
        if key in seen:
            continue
        seen.add(key)
        skills.append(name)
    if not skills and getattr(job, "description_text", None):
        text = job.description_text or ""
        for token in re.findall(r"\b(Python|JavaScript|TypeScript|React|SQL|AWS|Kubernetes|FastAPI)\b", text):
            if token.lower() not in seen:
                seen.add(token.lower())
                skills.append(token)
    return skills[:12]


def build_questions(*, job: Any, job_id: str) -> list[dict[str, Any]]:
    """Deterministic question list for a job."""
    skills = _job_skills(job)
    title = (getattr(job, "title", None) or "this role").strip()
    company = (getattr(job, "company_name", None) or "the company").strip()
    seed = hashlib.sha256(f"{QUESTION_RULESET_VERSION}:{job_id}".encode()).hexdigest()

    out: list[dict[str, Any]] = []
    skill_pool = _stable_order(seed, skills) if skills else ["your core technical skills"]
    for i, skill in enumerate(skill_pool[:4]):
        tpl = _BEHAVIORAL_TEMPLATES[i % len(_BEHAVIORAL_TEMPLATES)]
        qid = hashlib.sha256(f"{seed}:beh:{i}:{skill}".encode()).hexdigest()[:16]
        out.append(
            {
                "question_id": qid,
                "kind": "behavioral",
                "skill_grounding": skill,
                "text": tpl.format(skill=skill),
            }
        )

    for j, tpl in enumerate(_ROLE_TEMPLATES):
        qid = hashlib.sha256(f"{seed}:role:{j}".encode()).hexdigest()[:16]
        out.append(
            {
                "question_id": qid,
                "kind": "motivation",
                "skill_grounding": None,
                "text": tpl.format(title=title, company=company),
            }
        )

    sit_skills = _stable_order(seed + ":sit", skill_pool)[:2]
    for k, skill in enumerate(sit_skills):
        tpl = _SITUATIONAL_TEMPLATES[k % len(_SITUATIONAL_TEMPLATES)]
        qid = hashlib.sha256(f"{seed}:sit:{k}:{skill}".encode()).hexdigest()[:16]
        out.append(
            {
                "question_id": qid,
                "kind": "situational",
                "skill_grounding": skill,
                "text": tpl.format(skill=skill),
            }
        )

    # Trim to 5–8 deterministically
    texts_ordered = _stable_order(seed + ":final", [q["text"] for q in out])
    by_text = {q["text"]: q for q in out}
    ordered = [by_text[t] for t in texts_ordered]
    target = _MIN_Q + (int(seed[:2], 16) % (_MAX_Q - _MIN_Q + 1))
    return ordered[:target]