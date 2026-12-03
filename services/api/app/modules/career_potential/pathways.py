"""Deterministic career pathway engine (vertical / adjacent / cross-domain)."""

from __future__ import annotations

from typing import Any

from app.modules.career_potential.gaps import development_recommendations, map_requirements
from app.modules.career_potential.occupations import (
    all_pathways,
    get_occupation,
)
from app.modules.career_potential.profile import skill_index
from app.modules.career_potential.readiness import assess_pathway_readiness
from app.modules.career_potential.versions import PATHWAY_RULESET_VERSION
from app.modules.resume_intelligence_v2.taxonomy import get_skill


def _supporting_skills(profile: dict[str, Any], occupation: dict[str, Any]) -> list[dict[str, Any]]:
    index = skill_index(profile)
    needed = set(occupation.get("mandatory_skills") or []) | set(occupation.get("preferred_skills") or [])
    out = []
    for sid, cls in index.items():
        if sid not in needed and cls not in (
            "demonstrated_employment",
            "demonstrated_project",
            "inferred_transferable",
        ):
            continue
        if sid in needed or cls == "inferred_transferable":
            skill = get_skill(sid) or {}
            out.append(
                {
                    "skill_id": sid,
                    "display_name": skill.get("name") or sid,
                    "classification": cls,
                }
            )
    return out[:20]


def _supporting_experiences(profile: dict[str, Any]) -> list[str]:
    roles = [r.get("raw") for r in (profile.get("roles") or []) if r.get("raw")]
    projects = list(profile.get("projects") or [])
    return (roles + projects)[:10]


def evaluate_pathway(
    *,
    pathway: dict[str, Any],
    profile: dict[str, Any],
) -> dict[str, Any] | None:
    to_id = pathway["to_occupation_id"]
    occ = get_occupation(to_id)
    if occ is None:
        return None

    matched = set(profile.get("matched_occupation_ids") or [])
    from_ids = list(pathway.get("from_occupation_ids") or [])
    trigger_skills = set(pathway.get("trigger_skills") or [])
    index = skill_index(profile)

    relevant = False
    relevance_basis = []
    if from_ids and (matched & set(from_ids)):
        relevant = True
        relevance_basis.append("current_occupation_match")
    if from_ids and not relevant:
        # Soft: related occupation hints from skills
        hint_ids = {h["occupation_id"] for h in (profile.get("related_occupation_hints") or [])}
        if hint_ids & set(from_ids):
            relevant = True
            relevance_basis.append("skill_inferred_source_occupation")
    if trigger_skills and (trigger_skills & set(index.keys())):
        relevant = True
        relevance_basis.append("trigger_skills_present")
    # If candidate has no occupations yet but demonstrated skills overlap target, still surface as exploratory adjacent
    if not relevant and not matched and not from_ids:
        req = map_requirements(occupation=occ, profile=profile)
        if any(r["status"] in ("demonstrated", "claimed", "transferable") for r in req["mandatory"]):
            relevant = True
            relevance_basis.append("target_skill_overlap")

    if not relevant:
        return None

    req_map = map_requirements(occupation=occ, profile=profile)
    readiness = assess_pathway_readiness(
        requirement_map=req_map, profile=profile, occupation=occ
    )
    developments = development_recommendations(req_map)

    missing = [
        r
        for r in (req_map.get("mandatory") or [])
        if r["status"] in ("not_evidenced", "claimed", "partially_evidenced")
    ]
    transferable = [
        r
        for r in (req_map.get("mandatory") or []) + (req_map.get("preferred") or [])
        if r["status"] == "transferable"
    ]

    from_names = []
    for fid in from_ids:
        fo = get_occupation(fid)
        if fo:
            from_names.append(fo["name"])

    return {
        "pathway_id": pathway["pathway_id"],
        "kind": pathway["kind"],
        "from_occupation_ids": from_ids,
        "from_occupation_names": from_names,
        "to_occupation_id": to_id,
        "to_occupation_name": occ["name"],
        "to_family": occ.get("family"),
        "why_relevant": pathway.get("why_template"),
        "relevance_basis": relevance_basis,
        "supporting_skills": _supporting_skills(profile, occ),
        "supporting_experiences": _supporting_experiences(profile),
        "transferable_capabilities": transferable,
        "missing_or_unverified": missing,
        "requirement_map": req_map,
        "readiness": readiness,
        "development_recommendations": developments,
        "guarantee": False,
        "note": (
            "Illustrative pathway based on occupation seed and resume evidence — "
            "not a guarantee of transition, promotion, or employment."
        ),
    }


def build_pathways(profile: dict[str, Any]) -> list[dict[str, Any]]:
    results: list[dict[str, Any]] = []
    for pw in all_pathways():
        evaluated = evaluate_pathway(pathway=pw, profile=profile)
        if evaluated is not None:
            results.append(evaluated)

    # Prefer stronger readiness first, then kind order
    kind_rank = {"vertical": 0, "adjacent": 1, "cross_domain": 2}
    state_rank = {
        "strong_evidence_overlap": 0,
        "claimed_overlap": 1,
        "partial_overlap": 2,
        "exploratory": 3,
        "early_stage": 4,
    }

    def sort_key(p: dict[str, Any]) -> tuple:
        st = (p.get("readiness") or {}).get("state") or "early_stage"
        return (state_rank.get(st, 9), kind_rank.get(p.get("kind") or "", 9), p["pathway_id"])

    results.sort(key=sort_key)
    for p in results:
        p["pathway_ruleset_version"] = PATHWAY_RULESET_VERSION
    return results[:15]
