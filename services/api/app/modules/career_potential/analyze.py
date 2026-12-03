"""Orchestrate Career Potential Intelligence analysis (deterministic)."""

from __future__ import annotations

from typing import Any

from app.modules.career_potential.occupations import occupation_pack_meta
from app.modules.career_potential.pathways import build_pathways
from app.modules.career_potential.profile import build_career_profile
from app.modules.career_potential.versions import (
    ENGINE_VERSION,
    GAP_RULESET_VERSION,
    OCCUPATION_PACK_VERSION,
    PATHWAY_RULESET_VERSION,
    READINESS_VERSION,
)
from app.modules.resume_intelligence_v2.taxonomy import taxonomy_meta
from app.modules.resume_intelligence_v2.versions import TAXONOMY_PACK_VERSION


def analyze_career_potential(
    *,
    facts: list[Any] | None,
    candidate_key: str = "candidate",
) -> dict[str, Any]:
    profile = build_career_profile(facts=facts, candidate_key=candidate_key)
    pathways = build_pathways(profile)

    by_kind = {"vertical": [], "adjacent": [], "cross_domain": []}
    for p in pathways:
        k = p.get("kind") or "adjacent"
        if k in by_kind:
            by_kind[k].append(p["pathway_id"])

    return {
        "engine_version": ENGINE_VERSION,
        "pathway_ruleset_version": PATHWAY_RULESET_VERSION,
        "occupation_pack_version": OCCUPATION_PACK_VERSION,
        "gap_ruleset_version": GAP_RULESET_VERSION,
        "readiness_version": READINESS_VERSION,
        "taxonomy_pack_version": TAXONOMY_PACK_VERSION,
        "overall_employability_score": None,
        "career_profile": profile,
        "pathways": pathways,
        "pathway_index": by_kind,
        "occupation_pack": occupation_pack_meta(),
        "taxonomy": taxonomy_meta(),
        "disclaimers": [
            "CPI explains pathways from resume evidence — not hire, promotion, or salary predictions.",
            "Inferred transitions are never guaranteed.",
            "Recommendations do not invent courses, employers, or credentials.",
            "Protected attributes and university prestige are not used.",
            "Career gaps are not penalised.",
        ],
        "product_separation": {
            "resume_quality": "rq-2.0.0 — separate",
            "resume_intelligence": "ri-v2.1.2 — evidence input",
            "match": "match-1.0 — unchanged",
            "jsri": "rj-2.0.0 — separate",
            "tailoring": "tailor-1.0.0 — separate",
            "career_assistant": "conversational — not replaced",
            "cpi": ENGINE_VERSION,
        },
    }
