"""Factual integrity checks for candidate-edited tailor suggestions.

Rejects invented metrics, unsupported skill upgrades, and fabricated employers.
"""

from __future__ import annotations

import re
from typing import Any

from app.modules.profile.facts import confirmed_facts
from app.modules.resume_intelligence_v2.normalize import normalize_skill_term

_NUMBER_RE = re.compile(r"\b\d+(?:\.\d+)?%?\b")
_METRIC_WORDS = frozenset(
    {
        "increased",
        "decreased",
        "reduced",
        "grew",
        "improved",
        "saved",
        "generated",
        "revenue",
        "profit",
        "users",
        "customers",
    }
)


def _allowed_numbers(original: str, facts: list[Any]) -> set[str]:
    allowed = set(_NUMBER_RE.findall(original or ""))
    for f in confirmed_facts(facts):
        allowed |= set(_NUMBER_RE.findall(str(f.get("value") or "")))
    return allowed


def _confirmed_skill_ids(facts: list[Any]) -> set[str]:
    ids: set[str] = set()
    for f in confirmed_facts(facts):
        if f.get("kind") not in {"skill", "skills", "summary", "experience", "role"}:
            continue
        text = str(f.get("value") or "")
        # Normalize whole and comma parts
        parts = [text] + ([p.strip() for p in text.split(",")] if "," in text else [])
        for p in parts:
            if len(p) < 2:
                continue
            n = normalize_skill_term(p)
            if n.get("ok") and n.get("skill_id"):
                ids.add(n["skill_id"])
    return ids


def validate_edited_text(
    *,
    original: str,
    edited: str,
    facts: list[Any],
    path: str,
) -> tuple[bool, str]:
    """Return (ok, reason)."""
    edited = (edited or "").strip()
    original = (original or "").strip()
    if not edited:
        return False, "Edited text cannot be empty"
    if edited == original:
        return True, "unchanged"

    # New numbers not present in original/facts → inventing metrics
    allowed = _allowed_numbers(original, facts)
    for num in _NUMBER_RE.findall(edited):
        if num not in allowed:
            return False, f"Unsupported metric or number '{num}' — only use outcomes already on your resume"

    # Strong invention heuristic: metric verbs newly introduced with numbers already blocked;
    # also block brand-new employer-looking Title — Company if path is experience and not in facts
    if path.startswith("experience") and " — " in edited and " — " not in original:
        # Allow only if the phrase appears in some confirmed fact
        blob = " ".join(str(f.get("value") or "") for f in confirmed_facts(facts)).lower()
        if edited.lower() not in blob and edited.split(" — ")[0].lower() not in blob:
            return False, "Cannot invent a new employer or role line"

    # Skills path: each skill token must map to confirmed skill or appear in original
    if path == "skills" or path.startswith("skills"):
        allowed_ids = _confirmed_skill_ids(facts)
        for part in [p.strip() for p in edited.split(",") if p.strip()]:
            if part.lower() in (original or "").lower():
                continue
            n = normalize_skill_term(part)
            if n.get("ok") and n.get("skill_id") and n["skill_id"] not in allowed_ids:
                return False, f"Skill '{part}' is not on your confirmed resume facts"
            if not n.get("ok") and part.lower() not in blob_lower(facts) and part.lower() not in original.lower():
                return False, f"Unsupported skill '{part}' — add it via resume facts first if genuine"

    return True, "ok"


def blob_lower(facts: list[Any]) -> str:
    return " ".join(str(f.get("value") or "") for f in confirmed_facts(facts)).lower()


def ensure_no_skill_upgrade(
    *,
    suggestion: dict[str, Any],
    jsri_requirements: list[dict[str, Any]] | None,
) -> tuple[bool, str]:
    """Refuse suggestions that would reclassify claimed→demonstrated."""
    if suggestion.get("kind") == "upgrade_to_demonstrated":
        return False, "Cannot upgrade claimed skills to demonstrated without new employment evidence"
    # proposed_text must not claim "demonstrated" falsely
    prop = str(suggestion.get("proposed_text") or "").lower()
    if "demonstrated in employment" in prop and suggestion.get("kind") != "highlight_existing_skill":
        return False, "Suggestion improperly claims demonstration"
    return True, "ok"
