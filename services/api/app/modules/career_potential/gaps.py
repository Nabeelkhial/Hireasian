"""Skill-gap and development recommendations for a pathway target occupation."""

from __future__ import annotations

from typing import Any

from app.modules.career_potential.profile import skill_index
from app.modules.career_potential.versions import GAP_RULESET_VERSION
from app.modules.resume_intelligence_v2.normalize import relationship_between
from app.modules.resume_intelligence_v2.taxonomy import get_skill

_DEV_ACTIONS = {
    "ha_skill_sql": {
        "objective": "Build practical SQL proficiency",
        "why": "SQL underpins analysis and data-informed decisions in many pathways.",
        "actions": [
            "Complete a small project querying a real dataset end-to-end",
            "Document queries you already run at work as demonstrated evidence",
            "Take ownership of a recurring reporting task",
        ],
    },
    "ha_skill_stakeholder_management": {
        "objective": "Develop stakeholder management experience",
        "why": "Pathway roles often require aligning priorities across teams.",
        "actions": [
            "Own a cross-functional initiative with documented outcomes",
            "Facilitate a recurring stakeholder sync and capture decisions",
            "Add evidence of negotiation or priority trade-offs you already made",
        ],
    },
    "ha_skill_kubernetes": {
        "objective": "Gain hands-on cloud infrastructure / Kubernetes experience",
        "why": "Infrastructure tooling is frequently required for platform and DevOps paths.",
        "actions": [
            "Deploy a personal or work service with containers and document it",
            "Pair with platform engineers on an incident or release",
            "Develop a technical capability via hands-on labs — avoid unpaid cert shopping as a default",
        ],
    },
    "ha_skill_financial_analysis": {
        "objective": "Develop budgeting and forecasting experience",
        "why": "Finance pathways need evidenced analysis beyond bookkeeping.",
        "actions": [
            "Own a measurable forecasting or variance analysis deliverable",
            "Build a relevant project with transparent assumptions",
            "Document existing Excel models as demonstrated work",
        ],
    },
    "ha_skill_people_management_placeholder": {
        "objective": "Improve people-management experience",
        "why": "Management pathways need coaching and ownership evidence, not titles alone.",
        "actions": [
            "Mentor a colleague with documented feedback cycles",
            "Take ownership of hiring or performance conversations if available",
            "Lead a small project team and record outcomes",
        ],
    },
}


def _classify_requirement(skill_id: str, index: dict[str, str]) -> str:
    if skill_id in index:
        cls = index[skill_id]
        if cls in ("demonstrated_employment", "demonstrated_project"):
            return "demonstrated"
        if cls == "explicitly_claimed":
            return "claimed"
        if cls in ("supported_education", "supported_certification"):
            return "partially_evidenced"
        if cls == "inferred_transferable":
            return "transferable"
        return "partially_evidenced"

    # Transferable via taxonomy relation from any evidenced skill
    for sid, cls in index.items():
        rel = relationship_between(sid, skill_id)
        if rel in ("equivalent", "related", "transferable"):
            if cls in ("demonstrated_employment", "demonstrated_project"):
                return "transferable"
            if cls == "explicitly_claimed":
                return "partially_evidenced"
    return "not_evidenced"


def map_requirements(
    *,
    occupation: dict[str, Any],
    profile: dict[str, Any],
) -> dict[str, Any]:
    index = skill_index(profile)
    mandatory = list(occupation.get("mandatory_skills") or [])
    preferred = list(occupation.get("preferred_skills") or [])

    def row(skill_id: str, priority: str) -> dict[str, Any]:
        status = _classify_requirement(skill_id, index)
        skill = get_skill(skill_id) or {}
        return {
            "skill_id": skill_id,
            "display_name": skill.get("name") or skill_id,
            "priority": priority,
            "status": status,
            "note": (
                "Claimed is not demonstrated"
                if status == "claimed"
                else (
                    "Partial support (education/cert) is not professional competence"
                    if status == "partially_evidenced"
                    else None
                )
            ),
        }

    mapped_m = [row(s, "mandatory") for s in mandatory]
    mapped_p = [row(s, "preferred") for s in preferred]

    # any_of_mandatory: satisfied if at least one mandatory is demonstrated/claimed/transferable
    any_of = bool(occupation.get("any_of_mandatory"))
    if any_of and mandatory:
        ok = any(r["status"] in ("demonstrated", "claimed", "transferable", "partially_evidenced") for r in mapped_m)
        mandatory_satisfied = ok
    elif not mandatory:
        mandatory_satisfied = True
    else:
        mandatory_satisfied = all(
            r["status"] in ("demonstrated", "claimed", "transferable") for r in mapped_m
        )

    return {
        "gap_ruleset_version": GAP_RULESET_VERSION,
        "mandatory": mapped_m,
        "preferred": mapped_p,
        "mandatory_satisfied_heuristic": mandatory_satisfied,
        "any_of_mandatory": any_of,
    }


def development_recommendations(requirement_map: dict[str, Any]) -> list[dict[str, Any]]:
    recs: list[dict[str, Any]] = []
    for r in (requirement_map.get("mandatory") or []) + (requirement_map.get("preferred") or []):
        if r["status"] in ("demonstrated",):
            continue
        if r["status"] == "claimed" and r["priority"] == "preferred":
            continue
        sid = r["skill_id"]
        template = _DEV_ACTIONS.get(sid)
        if template is None:
            # Generic — still useful, no invented courses
            if r["status"] == "not_evidenced":
                template = {
                    "objective": f"Develop evidence for {r['display_name']}",
                    "why": f"{r['display_name']} appears among pathway requirements and is not evidenced on your resume.",
                    "actions": [
                        "Build a relevant project and document outcomes",
                        "Take ownership of a measurable responsibility using this capability",
                        "Gain relevant workplace experience if available",
                        "Document evidence of demonstrated competence you already have",
                    ],
                }
            elif r["status"] == "claimed":
                template = {
                    "objective": f"Demonstrate {r['display_name']} in employment or projects",
                    "why": "The skill is claimed but not yet shown as demonstrated work.",
                    "actions": [
                        "Add a bullet describing real work involving this skill",
                        "Ship a project that uses it and capture the outcome",
                        "Avoid inventing metrics — only use outcomes you can support",
                    ],
                }
            else:
                template = {
                    "objective": f"Strengthen evidence for {r['display_name']}",
                    "why": "Current support is partial or transferable only.",
                    "actions": [
                        "Convert transferable experience into a concrete delivered example",
                        "Develop the technical or domain capability hands-on",
                        "Complete relevant training only if it produces demonstrable work — certifications are optional, not default",
                    ],
                }
        recs.append(
            {
                "recommendation_id": f"dev_{sid}",
                "skill_id": sid,
                "priority": r["priority"],
                "current_status": r["status"],
                "objective": template["objective"],
                "why": template["why"],
                "suggested_actions": template["actions"],
                "paid_certification_default": False,
            }
        )
    # Deduplicate by skill
    seen: set[str] = set()
    unique: list[dict[str, Any]] = []
    for rec in recs:
        if rec["skill_id"] in seen:
            continue
        seen.add(rec["skill_id"])
        unique.append(rec)
    return unique[:12]
