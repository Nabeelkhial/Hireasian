"""Deterministic skill term → canonical skill normalisation."""

from __future__ import annotations

import re
from typing import Any

from app.modules.resume_intelligence_v2.taxonomy import all_skills, get_skill, mint_unmapped_id

# Ambiguous abbreviations that must not auto-map
_AMBIGUOUS = frozenset({"ai", "ml", "pm", "cs", "js", "go", "r", "c"})


def _norm(text: str) -> str:
    t = text.strip().lower()
    t = t.replace("–", "-").replace("—", "-")
    t = re.sub(r"\s+", " ", t)
    return t


def _build_alias_index() -> dict[str, tuple[str, str]]:
    """normalized term -> (skill_id, match_tier)."""
    idx: dict[str, tuple[str, str]] = {}
    for sid, rec in all_skills().items():
        idx[_norm(rec["name"])] = (sid, "exact_canonical")
        for alias in rec.get("aliases") or []:
            key = _norm(str(alias))
            # Prefer canonical name over alias if collision
            if key not in idx:
                idx[key] = (sid, "exact_alias")
    return idx


_ALIAS_INDEX = _build_alias_index()


def normalize_skill_term(term: str) -> dict[str, Any]:
    """
    Returns match hierarchy result.
    Tiers: exact_canonical | exact_alias | approved_synonym | related | transferable | unresolved | ambiguous
    Never silently upgrades related → equivalent.
    """
    raw = (term or "").strip()
    if not raw:
        return {
            "ok": False,
            "tier": "unresolved",
            "skill_id": None,
            "display_name": None,
            "original_term": term,
            "mapping_confidence": 0.0,
            "needs_review": True,
        }

    key = _norm(raw)
    # Ambiguous short tokens
    if key in _AMBIGUOUS and key not in { _norm(s["name"]) for s in all_skills().values() }:
        # "pm" is alias for product management — allow via index; others stay ambiguous
        if key not in _ALIAS_INDEX:
            return {
                "ok": False,
                "tier": "ambiguous",
                "skill_id": None,
                "display_name": raw,
                "original_term": raw,
                "mapping_confidence": 0.2,
                "needs_review": True,
                "note": "Ambiguous abbreviation — candidate review required",
            }

    hit = _ALIAS_INDEX.get(key)
    if hit:
        sid, tier = hit
        rec = get_skill(sid) or {}
        return {
            "ok": True,
            "tier": tier,
            "skill_id": sid,
            "display_name": rec.get("name") or raw,
            "original_term": raw,
            "mapping_confidence": 0.98 if tier == "exact_canonical" else 0.92,
            "needs_review": False,
            "external_mappings": _external(sid),
            "related_skill_ids": list(rec.get("related") or []),
            "transferable_to_ids": list(rec.get("transferable_to") or []),
        }

    # Substring containment for multi-word (conservative)
    for sid, rec in all_skills().items():
        name_n = _norm(rec["name"])
        if len(name_n) >= 4 and (name_n in key or key in name_n):
            return {
                "ok": True,
                "tier": "approved_synonym",
                "skill_id": sid,
                "display_name": rec["name"],
                "original_term": raw,
                "mapping_confidence": 0.75,
                "needs_review": True,
                "external_mappings": _external(sid),
                "related_skill_ids": list(rec.get("related") or []),
                "transferable_to_ids": list(rec.get("transferable_to") or []),
                "note": "Fuzzy containment match — review recommended",
            }

    # Unmapped first-class skill
    uid = mint_unmapped_id(raw)
    return {
        "ok": True,
        "tier": "unresolved",
        "skill_id": uid,
        "display_name": raw,
        "original_term": raw,
        "mapping_confidence": 0.55,
        "needs_review": False,
        "unmapped": True,
        "external_mappings": [],
        "related_skill_ids": [],
        "transferable_to_ids": [],
    }


def _external(skill_id: str) -> list[dict[str, Any]]:
    rec = get_skill(skill_id)
    if not rec:
        return []
    out = []
    ext = rec.get("external") or {}
    for tax, eid in ext.items():
        if eid:
            out.append(
                {
                    "taxonomy": tax,
                    "external_id": eid,
                    "relationship": "exact",
                    "mapping_confidence": 0.9,
                    "review_status": "reviewed",
                }
            )
    return out


def relationship_between(a_id: str, b_id: str) -> str | None:
    """Return equivalent|related|transferable|None — never invent equivalence."""
    if a_id == b_id:
        return "equivalent"
    a = get_skill(a_id)
    b = get_skill(b_id)
    if not a or not b:
        return None
    if b_id in (a.get("equivalents") or []) or a_id in (b.get("equivalents") or []):
        return "equivalent"
    if b_id in (a.get("related") or []) or a_id in (b.get("related") or []):
        return "related"
    if b_id in (a.get("transferable_to") or []) or a_id in (b.get("transferable_to") or []):
        return "transferable"
    return None
