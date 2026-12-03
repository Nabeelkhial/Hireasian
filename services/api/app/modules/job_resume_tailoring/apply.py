"""Apply candidate-approved suggestions to a job-specific resume document."""

from __future__ import annotations

import copy
from datetime import datetime, timezone
from typing import Any

from app.modules.job_resume_tailoring.integrity import ensure_no_skill_upgrade, validate_edited_text


def _set_path(document: dict[str, Any], path: str, value: Any) -> None:
    if path == "summary":
        document["summary"] = value
        return
    if path == "skills":
        if isinstance(value, str):
            document["skills"] = [p.strip() for p in value.split(",") if p.strip()]
        elif isinstance(value, list):
            document["skills"] = value
        return
    if path == "experience_order":
        # value should be list of experience dicts
        if isinstance(value, list):
            document["experience"] = value
        return
    if path.startswith("experience.") and ".bullets." in path:
        # experience.{i}.bullets.{j}
        parts = path.split(".")
        i, j = int(parts[1]), int(parts[3])
        exp = list(document.get("experience") or [])
        while len(exp) <= i:
            exp.append({"title": "", "company": "", "dates": "", "bullets": []})
        bullets = list(exp[i].get("bullets") or [])
        while len(bullets) <= j:
            bullets.append("")
        bullets[j] = value
        exp[i]["bullets"] = bullets
        document["experience"] = exp
        return
    if path == "experience.new_bullet":
        exp = list(document.get("experience") or [])
        if not exp:
            exp.append({"title": "", "company": "", "dates": "", "bullets": [value]})
        else:
            bullets = list(exp[0].get("bullets") or [])
            bullets.append(value)
            exp[0]["bullets"] = bullets
        document["experience"] = exp
        return
    raise ValueError(f"Unsupported document path: {path}")


def apply_suggestion_decision(
    *,
    document: dict[str, Any],
    suggestion: dict[str, Any],
    decision: str,
    edited_text: str | None,
    facts: list[Any],
    jsri_requirements: list[dict[str, Any]] | None = None,
) -> tuple[dict[str, Any], dict[str, Any]]:
    """Apply accept/reject/edit to document.

    Returns (new_document, history_entry).
    Reject leaves document unchanged.
    """
    if decision not in ("accept", "reject", "edit"):
        raise ValueError("decision must be accept, reject, or edit")

    ok, reason = ensure_no_skill_upgrade(suggestion=suggestion, jsri_requirements=jsri_requirements)
    if not ok:
        raise ValueError(reason)

    path = str(suggestion.get("path") or "")
    original = str(suggestion.get("original_text") or "")
    proposed = str(suggestion.get("proposed_text") or "")
    before = copy.deepcopy(document)
    after = copy.deepcopy(document)
    now = datetime.now(timezone.utc).isoformat()

    if decision == "reject":
        return after, {
            "at": now,
            "suggestion_id": suggestion.get("suggestion_id"),
            "decision": "reject",
            "path": path,
            "before_text": original,
            "after_text": original,
            "note": "Rejected — master resume and this version unchanged for this suggestion",
        }

    text = edited_text if decision == "edit" or (edited_text and decision == "accept") else proposed
    if suggestion.get("requires_input") and decision in ("accept", "edit"):
        text = (edited_text or "").strip()
        if not text:
            raise ValueError("This suggestion needs your own text — we will not invent it")

    if decision == "edit" and edited_text is None:
        raise ValueError("edit requires edited_text")

    # Reorder experience uses structured payload
    if path == "experience_order" and decision in ("accept", "edit"):
        ranked = suggestion.get("proposed_experience")
        if not isinstance(ranked, list):
            raise ValueError("Missing proposed experience order")
        after["experience"] = copy.deepcopy(ranked)
        return after, {
            "at": now,
            "suggestion_id": suggestion.get("suggestion_id"),
            "decision": decision,
            "path": path,
            "before_text": original,
            "after_text": proposed,
        }

    ok, reason = validate_edited_text(
        original=original, edited=text or "", facts=facts, path=path
    )
    if not ok:
        raise ValueError(reason)

    _set_path(after, path, text)
    return after, {
        "at": now,
        "suggestion_id": suggestion.get("suggestion_id"),
        "decision": decision,
        "path": path,
        "before_text": original,
        "after_text": text,
        "document_before_summary": (before.get("summary") or "")[:120],
    }
