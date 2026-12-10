from __future__ import annotations

from typing import Any

from pydantic import BaseModel, Field

from app.modules.ai_gateway import complete
from app.modules.profile.facts import confirmed_facts
from app.platform.workflow import register_workflow


class TailorSuggestion(BaseModel):
    id: str
    label: str
    detail: str
    accepted: bool = True


class TailorPackage(BaseModel):
    cover_letter: str = ""
    resume_excerpt: str = ""
    resume_headline: str = ""
    suggestions: list[TailorSuggestion] = Field(default_factory=list)
    answers: list[dict[str, str]] = Field(default_factory=list)
    ai_parts: list[str] = Field(default_factory=list)


def _build_package(payload: dict[str, Any]) -> dict[str, Any]:
    """Deterministic tailor from confirmed facts only — never invents claims."""
    candidate = payload.get("candidate") or {}
    job = payload.get("job") or {}
    answers_in = payload.get("answers") or {}
    facts = confirmed_facts(payload.get("facts") or [])

    name = " ".join(
        p for p in [str(candidate.get("first") or ""), str(candidate.get("last") or "")] if p
    ).strip() or "Candidate"
    title = str(job.get("title") or "this role")
    company = str(job.get("company_name") or "the company")
    location = str(job.get("location") or "")

    roles = [f["value"] for f in facts if f.get("kind") in {"role", "experience"}][:4]
    skills = [f["value"] for f in facts if f.get("kind") in {"skill", "skills"}][:8]
    summary = next((f["value"] for f in facts if f.get("kind") == "summary"), "")

    lead = roles[0] if roles else summary or "your confirmed experience"
    cover = (
        f"I am applying for {title} at {company}. "
        f"My background includes {lead}. "
        f"I would welcome the chance to contribute — every claim here is on my OpenJobClaw profile."
    )
    if len(cover) > 600:
        cover = cover[:597] + "..."

    excerpt_bits = [name]
    if roles:
        excerpt_bits.append(roles[0])
    if location or candidate.get("country"):
        excerpt_bits.append(str(location or candidate.get("country")))
    if summary:
        excerpt_bits.append(summary)
    elif roles[1:]:
        excerpt_bits.extend(roles[1:3])
    if skills:
        excerpt_bits.append("Skills: " + ", ".join(skills))

    suggestions = [
        {
            "id": "lead",
            "label": "Lead with your most relevant role",
            "detail": f"Surfaces “{roles[0][:80]}” first for this posting." if roles else "Uses your confirmed roles.",
            "accepted": True,
        },
        {
            "id": "skills",
            "label": "Highlight matching skills",
            "detail": f"Includes {', '.join(skills[:4])}." if skills else "Uses confirmed skills only.",
            "accepted": True,
        },
        {
            "id": "trim",
            "label": "Keep the excerpt focused",
            "detail": "Trims older bullets so the first screen stays on-topic — no new claims.",
            "accepted": True,
        },
    ]

    answer_rows = []
    if answers_in.get("work_auth"):
        answer_rows.append(
            {
                "label": f"Allowed to work in {location or 'this country'}?",
                "value": str(answers_in["work_auth"]),
                "source": "You answered",
            }
        )
    if answers_in.get("notice"):
        answer_rows.append(
            {
                "label": "Notice period",
                "value": str(answers_in["notice"]),
                "source": "You answered",
            }
        )
    if answers_in.get("motivation"):
        answer_rows.append(
            {
                "label": "Why this role?",
                "value": str(answers_in["motivation"]),
                "source": "You answered",
            }
        )

    return {
        "cover_letter": cover,
        "resume_excerpt": "\n".join(excerpt_bits),
        "resume_headline": f"{name} · tailored for {company}",
        "suggestions": suggestions,
        "answers": answer_rows,
        "ai_parts": ["cover_letter", "suggestions"],
        "_fallback": {
            "cover_letter": cover,
            "resume_excerpt": "\n".join(excerpt_bits),
            "resume_headline": f"{name} · tailored for {company}",
            "suggestions": suggestions,
            "answers": answer_rows,
            "ai_parts": ["cover_letter", "suggestions"],
        },
    }


def tailor_application_workflow(input: dict[str, Any]) -> TailorPackage:
    raw = _build_package(input)

    def handler(_inp: dict[str, Any]) -> dict[str, Any]:
        return {
            "cover_letter": raw["cover_letter"],
            "resume_excerpt": raw["resume_excerpt"],
            "resume_headline": raw["resume_headline"],
            "suggestions": raw["suggestions"],
            "answers": raw["answers"],
            "ai_parts": raw["ai_parts"],
        }

    return complete(
        "tailor_application",
        TailorPackage,
        {"_fallback": handler({})},
        candidate_id=str((input.get("candidate") or {}).get("id") or "") or None,
        job_id=str((input.get("job") or {}).get("id") or "") or None,
        handler=handler,
    )


register_workflow("application.tailor", tailor_application_workflow)
