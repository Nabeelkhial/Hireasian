"""Deterministic, honest resume improvement suggestions for a job."""

from __future__ import annotations

import hashlib
from typing import Any


def _iid(kind: str, key: str) -> str:
    digest = hashlib.sha256(f"{kind}:{key}".encode("utf-8")).hexdigest()[:12]
    return f"imp_{kind}_{digest}"


def build_improvements(mapped_requirements: list[dict[str, Any]]) -> list[dict[str, Any]]:
    items: list[dict[str, Any]] = []
    seen: set[str] = set()

    def add(item: dict[str, Any]) -> None:
        iid = item["improvement_id"]
        if iid in seen:
            return
        seen.add(iid)
        items.append(item)

    for r in mapped_requirements:
        if r.get("priority") == "responsibility":
            continue
        mapping = r.get("mapping") or {}
        cls = mapping.get("classification")
        name = r.get("display_name") or r.get("display_text") or "this requirement"
        rid = r["requirement_id"]

        if cls == "explicitly_claimed":
            add(
                {
                    "improvement_id": _iid("clarify_claim", rid),
                    "kind": "make_skill_visible",
                    "requirement_id": rid,
                    "title": f"Attach real work evidence for {name}",
                    "action": (
                        f"If you have used {name} in a role or project, add a bullet that states "
                        "what you did and the outcome you can substantiate — do not invent metrics."
                    ),
                    "why": "Claimed skills without work evidence read as weaker for this job",
                    "requires_confirmation": True,
                    "auto_applies": False,
                }
            )
        elif cls == "partial_evidence":
            add(
                {
                    "improvement_id": _iid("clarify_partial", rid),
                    "kind": "clarify_responsibility",
                    "requirement_id": rid,
                    "title": f"Clarify how your experience relates to {name}",
                    "action": (
                        "Rewrite the related bullet so the connection to this requirement is explicit. "
                        "Only describe work you actually did."
                    ),
                    "why": "Related or partial evidence may be overlooked by readers",
                    "requires_confirmation": True,
                    "auto_applies": False,
                }
            )
        elif cls == "transferable_evidence":
            add(
                {
                    "improvement_id": _iid("label_transfer", rid),
                    "kind": "clarify_project",
                    "requirement_id": rid,
                    "title": f"Decide whether transferable evidence applies to {name}",
                    "action": (
                        "If the transferable signal is accurate, confirm it in Resume insights. "
                        "If not, reject it so it is not shown as relevant."
                    ),
                    "why": "Transferable evidence must stay explicitly labelled",
                    "requires_confirmation": True,
                    "auto_applies": False,
                }
            )
        elif cls == "no_evidence_found" and r.get("kind") == "skill" and r.get("priority") == "mandatory":
            add(
                {
                    "improvement_id": _iid("gap_skill", rid),
                    "kind": "add_existing_evidence",
                    "requirement_id": rid,
                    "title": f"Add evidence for {name} only if you already have it",
                    "action": (
                        f"If you genuinely have experience with {name}, add it to your resume facts "
                        "with a supporting bullet. Do not keyword-stuff skills you have not used."
                    ),
                    "why": "This mandatory skill is not evidenced on your current resume",
                    "requires_confirmation": True,
                    "auto_applies": False,
                    "note": "Missing evidence is not proof you lack the skill",
                }
            )
        elif cls in ("supported_education", "supported_certification"):
            add(
                {
                    "improvement_id": _iid("cert_limit", rid),
                    "kind": "clarify_responsibility",
                    "requirement_id": rid,
                    "title": f"Separate coursework/cert from hands-on use of {name}",
                    "action": (
                        "If you applied this in a job or project, say so explicitly. "
                        "Education or a certificate alone does not prove practical competence."
                    ),
                    "why": "Readers may over-read certifications as demonstrated skill",
                    "requires_confirmation": True,
                    "auto_applies": False,
                }
            )

    # Cap list — prioritise mandatory skill gaps
    items.sort(
        key=lambda x: (
            0 if "gap_" in x["improvement_id"] else 1,
            0 if "clarify_claim" in x["improvement_id"] else 1,
            x["improvement_id"],
        )
    )
    return items[:20]
