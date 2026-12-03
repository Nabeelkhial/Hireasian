"""Anchors from confirmed resume facts only — never invented experience."""

from __future__ import annotations

from typing import Any

from app.modules.profile.facts import confirmed_facts


def build_story_seeds(facts: list[Any], *, limit: int = 8) -> list[dict[str, Any]]:
    """Return short anchors the candidate can use in STAR answers."""
    seeds: list[dict[str, Any]] = []
    for f in confirmed_facts(facts):
        kind = str(f.get("kind") or "").lower()
        value = str(f.get("value") or "").strip()
        if not value:
            continue
        anchor_kind = "other"
        if kind in {"role", "experience", "employment"}:
            anchor_kind = "experience"
        elif kind in {"skill", "skills"}:
            anchor_kind = "skill"
        elif kind == "summary":
            anchor_kind = "summary"
        elif kind in {"project", "projects"}:
            anchor_kind = "project"
        else:
            continue
        seeds.append(
            {
                "anchor_id": f"anchor-{len(seeds)+1}",
                "kind": anchor_kind,
                "text": value[:500],
                "source": "confirmed_fact",
            }
        )
        if len(seeds) >= limit:
            break
    return seeds