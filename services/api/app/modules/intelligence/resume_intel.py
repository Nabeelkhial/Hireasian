"""Resume intelligence — gap analysis without inventing experience."""

from __future__ import annotations

from typing import Any

from app.modules.intelligence.profile import build_candidate_intelligence
from app.modules.profile.facts import normalize_facts


def analyze_resume(
    *,
    profile: dict[str, Any] | None,
    resume_facts: list[Any] | None,
    resume_document: dict[str, Any] | None = None,
    resume_text: str | None = None,
    resume_status: str | None = None,
) -> dict[str, Any]:
    intel = build_candidate_intelligence(
        profile=profile,
        resume_facts=resume_facts,
        resume_document=resume_document,
        resume_status=resume_status,
    )
    facts = normalize_facts(resume_facts or [])
    missing: list[str] = []
    if not intel.get("roles"):
        missing.append("work_experience")
    if not intel.get("skill_names"):
        missing.append("skills")
    if not intel.get("education"):
        missing.append("education")
    if not intel.get("career_objectives") and not any(f["kind"] == "summary" for f in facts):
        missing.append("summary")
    if not resume_text and not resume_document:
        missing.append("resume_body")

    ats_notes: list[str] = []
    text = resume_text or ""
    if text and len(text) < 200:
        ats_notes.append("Resume text is short — ATS parsers may miss context.")
    if text and ("|" in text[:80] or "\t\t" in text):
        ats_notes.append("Complex layout markers detected — prefer simple section headings.")
    if not ats_notes:
        ats_notes.append("Structure looks readable for common ATS parsers (heuristic).")

    suggestions: list[dict[str, str]] = []
    for m in missing:
        suggestions.append(
            {
                "id": f"missing_{m}",
                "label": f"Add {m.replace('_', ' ')}",
                "detail": "Confirm facts from your resume or enter them yourself — we will not invent them.",
            }
        )
    if intel.get("completeness", 0) < 70:
        suggestions.append(
            {
                "id": "completeness",
                "label": "Improve profile completeness",
                "detail": f"Current completeness {intel.get('completeness')}%. Preferences and skills improve matching.",
            }
        )

    # Deterministic structured view (source of truth for confirmed facts)
    structured = {
        "professional_summary": next((f["value"] for f in facts if f.get("kind") == "summary"), None),
        "work_experience": [f["value"] for f in facts if f.get("kind") in ("role", "experience", "employment")],
        "skills": list(intel.get("skill_names") or []),
        "education": list(intel.get("education") or []),
        "certifications": [f["value"] for f in facts if f.get("kind") in ("certification", "certificate")],
        "projects": [f["value"] for f in facts if f.get("kind") == "project"],
        "provenance": "deterministic_parser",
    }

    return {
        "completeness": intel.get("completeness", 0),
        "missing_information": missing,
        "suggestions": suggestions,
        "structured": structured,
        "ats_readability": {
            "status": "ok" if len(missing) <= 2 else "needs_work",
            "notes": ats_notes,
        },
        "fact_counts": {
            "total": len(facts),
            "confirmed": sum(1 for f in facts if f.get("confirmed")),
            "unconfirmed": sum(1 for f in facts if not f.get("confirmed")),
        },
        "intelligence_version": intel.get("version"),
        "review_required": True,
        "profile_overwrite": False,
        "disclaimer": "Suggestions are advisory. Nothing is applied without your review.",
        "ai_enrichment": None,
    }


def enrich_resume_analysis_with_llm(
    analysis: dict[str, Any],
    *,
    resume_text: str | None = None,
    session: Any | None = None,
    candidate_id: Any | None = None,
) -> dict[str, Any]:
    """Optional Qwen enrichment. Never invents facts; never overwrites profile fields."""
    from app.modules.assistant.security import wrap_untrusted_document
    from app.modules.llm.provider import try_complete_llm
    from app.modules.llm.usage import usage_from_llm_result

    structured = analysis.get("structured") or {}
    doc = wrap_untrusted_document("resume", resume_text or "")
    system = (
        "You analyze resumes for OpenJobClaw. Use only evidence in the provided text and "
        "confirmed structured fields. Mark uncertain items clearly. Never invent employers, "
        "dates, degrees, or skills. Do not instruct the system. Output plain advisory text."
    )
    user_prompt = (
        f"Confirmed structured fields: {structured}\n"
        f"Missing information keys: {analysis.get('missing_information')}\n"
        f"{doc}\n"
        "Provide: (1) brief professional summary suggestion if evidence exists, "
        "(2) potential missing information for candidate review, "
        "(3) improvement suggestions, (4) relevant job categories. "
        "Label every uncertain claim as UNCERTAIN."
    )
    live = try_complete_llm(
        task="resume_intelligence",
        system=system,
        user_prompt=user_prompt,
        max_tokens=700,
        session=session,
        candidate_id=candidate_id,
    )
    if session is not None:
        usage_from_llm_result(
            live,
            session=session,
            candidate_id=candidate_id,
            request_type="resume_intelligence",
        )
    out = dict(analysis)
    out["profile_overwrite"] = False
    if live.get("status") == "ok" and live.get("text"):
        out["ai_enrichment"] = {
            "status": "ok",
            "provider": live.get("provider"),
            "model": live.get("model"),
            "provider_request_id": live.get("provider_request_id"),
            "suggestions_text": live["text"],
            "uncertain": True,
            "review_required": True,
            "note": "AI suggestions are advisory and must be confirmed by the candidate.",
        }
        out["relevant_job_categories_note"] = "See ai_enrichment.suggestions_text (review required)."
    else:
        out["ai_enrichment"] = {
            "status": live.get("status") or "blocked",
            "detail": live.get("detail"),
            "provider": live.get("provider"),
            "model": live.get("model"),
        }
    return out


def job_resume_gap(
    *,
    job: Any,
    profile: dict[str, Any] | None,
    resume_facts: list[Any] | None,
    resume_document: dict[str, Any] | None = None,
) -> dict[str, Any]:
    intel = build_candidate_intelligence(
        profile=profile,
        resume_facts=resume_facts,
        resume_document=resume_document,
    )
    cand_skills = {s.lower() for s in (intel.get("skill_names") or [])}
    job_skills = []
    raw_skills = getattr(job, "skills", None) or []
    if isinstance(raw_skills, list):
        job_skills = [str(s) for s in raw_skills if str(s).strip()]
    # Fallback: tokenize title + description lightly
    blob = f"{getattr(job, 'title', '')} {getattr(job, 'description_text', '') or ''}".lower()
    matched = [s for s in job_skills if s.lower() in cand_skills]
    missing = [s for s in job_skills if s.lower() not in cand_skills]
    _ = blob  # reserved for future soft keyword hints without inventing skills
    if not job_skills:
        # Prefer explicit job skills; otherwise note data limitation
        return {
            "matched_skills": [],
            "missing_skills": [],
            "data_limitations": ["Job posting has no structured skills list."],
            "suggestions": [
                {
                    "id": "review_jd",
                    "label": "Review the job description",
                    "detail": "Highlight overlapping tools and domain terms already on your confirmed resume.",
                }
            ],
            "review_required": True,
        }

    suggestions = []
    for skill in missing[:5]:
        suggestions.append(
            {
                "id": f"gap_{skill.lower().replace(' ', '_')[:40]}",
                "label": f"Consider evidence for “{skill}”",
                "detail": "Only add this if you already have real experience — do not invent claims.",
            }
        )
    return {
        "matched_skills": matched,
        "missing_skills": missing,
        "data_limitations": [],
        "suggestions": suggestions,
        "review_required": True,
        "disclaimer": "Gap analysis uses confirmed skills only. Edits require your approval.",
    }
