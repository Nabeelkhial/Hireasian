"""Deterministic, fact-grounded tailoring suggestions for a job-specific resume version."""

from __future__ import annotations

import copy
import hashlib
from typing import Any

from app.modules.job_resume_tailoring.versions import SUGGESTION_RULESET_VERSION
from app.modules.profile.facts import confirmed_facts


def _sid(kind: str, key: str) -> str:
    digest = hashlib.sha256(f"{kind}:{key}".encode("utf-8")).hexdigest()[:12]
    return f"sug_{kind}_{digest}"


def _demonstrated_names(jsri: dict[str, Any] | None) -> list[str]:
    names: list[str] = []
    for r in (jsri or {}).get("requirements") or []:
        cls = (r.get("mapping") or {}).get("classification")
        if cls in ("demonstrated_employment", "demonstrated_project"):
            n = r.get("display_name") or r.get("display_text")
            if n:
                names.append(str(n))
    return names


def _claimed_names(jsri: dict[str, Any] | None) -> list[str]:
    names: list[str] = []
    for r in (jsri or {}).get("requirements") or []:
        cls = (r.get("mapping") or {}).get("classification")
        if cls == "explicitly_claimed":
            n = r.get("display_name") or r.get("display_text")
            if n:
                names.append(str(n))
    return names


def _gap_mandatory_skills(jsri: dict[str, Any] | None) -> list[dict[str, Any]]:
    out = []
    for r in (jsri or {}).get("requirements") or []:
        if r.get("priority") != "mandatory" or r.get("kind") != "skill":
            continue
        cls = (r.get("mapping") or {}).get("classification")
        if cls in ("no_evidence_found", "ambiguous_or_conflicting"):
            out.append(r)
    return out


def build_suggestions(
    *,
    document: dict[str, Any],
    facts: list[Any],
    jsri: dict[str, Any] | None,
    job_title: str = "",
) -> list[dict[str, Any]]:
    """Return suggestions with original_text, proposed_text, path, compare fields."""
    suggestions: list[dict[str, Any]] = []
    doc = copy.deepcopy(document or {})
    demonstrated = _demonstrated_names(jsri)
    claimed = _claimed_names(jsri)
    gaps = _gap_mandatory_skills(jsri)

    # 1. Reorder skills — put job-relevant confirmed skills first (no new skills)
    skills = [str(s).strip() for s in (doc.get("skills") or []) if str(s).strip()]
    if skills and (demonstrated or claimed):
        priority = [s for s in skills if any(d.lower() in s.lower() or s.lower() in d.lower() for d in demonstrated + claimed)]
        rest = [s for s in skills if s not in priority]
        if priority and priority + rest != skills:
            proposed = priority + rest
            suggestions.append(
                {
                    "suggestion_id": _sid("reorder_skills", ",".join(proposed[:5])),
                    "kind": "highlight_existing_skill",
                    "title": "Highlight job-relevant skills you already listed",
                    "path": "skills",
                    "original_text": ", ".join(skills),
                    "proposed_text": ", ".join(proposed),
                    "why": "Moves skills already on your resume that relate to this job earlier — does not add new skills",
                    "requires_input": False,
                    "auto_applies": False,
                    "jsri_grounded": True,
                }
            )

    # 2. Summary emphasis — only reorder/emphasize existing phrases; never invent
    summary = str(doc.get("summary") or "").strip()
    if summary and demonstrated:
        # Propose appending a grounded clause only if skill name already appears in facts/summary
        blob = " ".join(str(f.get("value") or "") for f in confirmed_facts(facts)).lower()
        extras = [d for d in demonstrated if d.lower() in blob and d.lower() not in summary.lower()]
        if extras:
            clause = f" Experience includes {', '.join(extras[:3])}."
            # Only if those words already exist in facts (not inventing)
            proposed = summary.rstrip(".") + "." + clause
            suggestions.append(
                {
                    "suggestion_id": _sid("summary_emphasize", extras[0]),
                    "kind": "improve_summary",
                    "title": "Mention demonstrated skills already on your resume in the summary",
                    "path": "summary",
                    "original_text": summary,
                    "proposed_text": proposed,
                    "why": "Uses skill names already evidenced on your profile — does not invent achievements",
                    "requires_input": False,
                    "auto_applies": False,
                    "jsri_grounded": True,
                }
            )
    elif not summary:
        suggestions.append(
            {
                "suggestion_id": _sid("summary_request", job_title or "job"),
                "kind": "request_input",
                "title": "Add a professional summary",
                "path": "summary",
                "original_text": "",
                "proposed_text": "",
                "why": "No summary on your resume yet — write one from your real experience",
                "requires_input": True,
                "input_prompt": "Write a short summary using only roles and skills you already confirmed. Do not invent metrics.",
                "auto_applies": False,
                "jsri_grounded": True,
            }
        )

    # 3. Reorder experience — roles whose bullets mention demonstrated skills first
    experience = list(doc.get("experience") or [])
    if len(experience) > 1 and demonstrated:
        def score(exp: dict[str, Any]) -> int:
            text = " ".join(
                [str(exp.get("title") or ""), str(exp.get("company") or "")]
                + [str(b) for b in (exp.get("bullets") or [])]
            ).lower()
            return sum(1 for d in demonstrated if d.lower() in text)

        ranked = sorted(experience, key=score, reverse=True)
        if [id(x) for x in ranked] != [id(x) for x in experience] and score(ranked[0]) > score(experience[0]):
            # Represent as serialized compare of titles order
            orig_order = " → ".join(
                str(e.get("title") or e.get("company") or "Role") for e in experience
            )
            new_order = " → ".join(str(e.get("title") or e.get("company") or "Role") for e in ranked)
            suggestions.append(
                {
                    "suggestion_id": _sid("reorder_exp", new_order[:80]),
                    "kind": "reorder_experience",
                    "title": "Lead with experience most relevant to this job",
                    "path": "experience_order",
                    "original_text": orig_order,
                    "proposed_text": new_order,
                    "proposed_experience": ranked,
                    "why": "Reorders existing roles only — does not invent employment",
                    "requires_input": False,
                    "auto_applies": False,
                    "jsri_grounded": True,
                }
            )

    # 4. Bullet clarity — only when evidence text exists that can be used as-is
    for i, exp in enumerate(experience):
        if not isinstance(exp, dict):
            continue
        bullets = list(exp.get("bullets") or [])
        for j, b in enumerate(bullets):
            text = str(b).strip()
            if not text:
                continue
            # If claimed skill name appears in bullet, suggest making action clearer without new numbers
            for c in claimed:
                if c.lower() in text.lower() and not text.lower().startswith(("built", "led", "owned", "designed", "implemented", "developed")):
                    proposed = f"Used {c} as part of: {text}"
                    if proposed == text:
                        continue
                    suggestions.append(
                        {
                            "suggestion_id": _sid("bullet", f"{i}:{j}:{c}"),
                            "kind": "rewrite_bullet",
                            "title": f"Clarify how this bullet relates to {c}",
                            "path": f"experience.{i}.bullets.{j}",
                            "original_text": text,
                            "proposed_text": proposed,
                            "why": "Clarifies an existing bullet — does not add metrics or new employers",
                            "requires_input": False,
                            "auto_applies": False,
                            "jsri_grounded": True,
                        }
                    )
                    break

    # 5. Gaps — request candidate input; never invent
    for g in gaps[:5]:
        name = g.get("display_name") or g.get("display_text") or "this skill"
        suggestions.append(
            {
                "suggestion_id": _sid("gap_input", g.get("requirement_id") or name),
                "kind": "request_input",
                "title": f"Do you have real experience with {name}?",
                "path": "experience.new_bullet",
                "original_text": "",
                "proposed_text": "",
                "why": (
                    f"No resume evidence found for {name}. If you genuinely have this experience, "
                    "add a bullet describing what you did — do not invent outcomes."
                ),
                "requires_input": True,
                "input_prompt": f"Describe real work involving {name}. Leave blank and reject if you do not have this experience.",
                "requirement_id": g.get("requirement_id"),
                "auto_applies": False,
                "jsri_grounded": True,
            }
        )

    for s in suggestions:
        s["ruleset_version"] = SUGGESTION_RULESET_VERSION
        s["status"] = "pending"

    return suggestions[:25]
