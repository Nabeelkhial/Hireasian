"""Evidence-backed career profile from resume facts + RI skill evidence."""

from __future__ import annotations

import re
from typing import Any

from app.modules.career_potential.occupations import all_occupations, get_occupation
from app.modules.profile.facts import confirmed_facts, normalize_facts
from app.modules.resume_intelligence_v2.evidence import build_skill_evidence
from app.modules.resume_intelligence_v2.taxonomy import get_skill

_SENIORITY_HINTS = re.compile(
    r"(?i)\b(senior|sr\.?|staff|principal|lead|head of|director|manager|vp|chief)\b"
)
_LEADERSHIP_HINTS = re.compile(
    r"(?i)\b(managed|led|coached|mentored|hired|performance review|direct reports|team of)\b"
)
_GAP_PENALTY_FORBIDDEN = True  # documented: we never score gaps


def _best_class(classes: set[str]) -> str:
    order = [
        "demonstrated_employment",
        "demonstrated_project",
        "supported_education",
        "supported_certification",
        "explicitly_claimed",
        "inferred_transferable",
    ]
    for c in order:
        if c in classes:
            return c
    return "unknown_or_insufficient"


def build_career_profile(
    *,
    facts: list[Any] | None,
    candidate_key: str = "candidate",
) -> dict[str, Any]:
    facts_n = normalize_facts(facts or [])
    confirmed = confirmed_facts(facts_n)
    evidence_payload = build_skill_evidence(facts_n, candidate_key=candidate_key)
    skills_raw = evidence_payload.get("skills") or []
    if isinstance(skills_raw, list):
        skills_block = {
            s["skill_id"]: s for s in skills_raw if isinstance(s, dict) and s.get("skill_id")
        }
    else:
        skills_block = skills_raw
    for inf in evidence_payload.get("inferred_transferable") or []:
        if isinstance(inf, dict) and inf.get("skill_id"):
            skills_block.setdefault(
                inf["skill_id"],
                {
                    "skill_id": inf["skill_id"],
                    "display_name": inf.get("display_name"),
                    "classifications": [inf.get("classification") or "inferred_transferable"],
                },
            )
    edges: list[dict[str, Any]] = []
    for meta in skills_block.values():
        edges.extend(meta.get("evidence") or [])

    demonstrated_skills: list[dict[str, Any]] = []
    claimed_skills: list[dict[str, Any]] = []
    supported_skills: list[dict[str, Any]] = []
    transferable_skills: list[dict[str, Any]] = []

    for sid, meta in skills_block.items():
        classes = set(meta.get("classifications") or [])
        best = _best_class(classes)
        entry = {
            "skill_id": sid,
            "display_name": meta.get("display_name") or (get_skill(sid) or {}).get("name") or sid,
            "classification": best,
            "classifications": sorted(classes),
            "note": None,
        }
        if best in ("demonstrated_employment", "demonstrated_project"):
            demonstrated_skills.append(entry)
        elif best == "explicitly_claimed":
            claimed_skills.append(entry)
        elif best in ("supported_education", "supported_certification"):
            entry["note"] = (
                "Education/certification support is not professional demonstration"
                if best == "supported_certification"
                else "Education support is not professional demonstration"
            )
            supported_skills.append(entry)
        elif best == "inferred_transferable":
            transferable_skills.append(entry)

    roles: list[dict[str, Any]] = []
    education: list[str] = []
    certifications: list[str] = []
    projects: list[str] = []
    tools: list[str] = []
    blob_parts: list[str] = []

    for f in confirmed:
        kind = str(f.get("kind") or "")
        value = str(f.get("value") or f.get("text") or "").strip()
        if not value:
            continue
        blob_parts.append(value)
        if kind in ("role", "employer", "experience", "summary"):
            if kind in ("role", "employer"):
                roles.append({"raw": value, "kind": kind})
        if kind in ("degree", "education"):
            education.append(value)
        if kind in ("certification", "certificate", "cert"):
            certifications.append(value)
        if kind == "project":
            projects.append(value)
        if kind in ("skill", "skills") and "excel" in value.lower():
            tools.append("Excel")

    text_blob = " ".join(blob_parts)
    seniority_evidence = bool(_SENIORITY_HINTS.search(text_blob))
    leadership_evidence = bool(_LEADERSHIP_HINTS.search(text_blob))
    # Title alone is not enough — flag when only title words match without leadership verbs
    title_seniority_only = False
    if seniority_evidence and not leadership_evidence:
        # still record as weak title signal
        title_seniority_only = True

    current_occupations: list[dict[str, Any]] = []
    previous_occupations: list[dict[str, Any]] = []
    matched_ids: list[str] = []
    role_text = " ".join(r["raw"] for r in roles).lower()
    for occ_id, occ in all_occupations().items():
        patterns = occ.get("title_patterns") or []
        if any(p in role_text for p in patterns):
            matched_ids.append(occ_id)
            current_occupations.append(
                {
                    "occupation_id": occ_id,
                    "name": occ["name"],
                    "family": occ.get("family"),
                    "match_basis": "title_pattern",
                    "note": "Occupation inferred from role titles — not a seniority or competence claim",
                }
            )

    # If no title match, infer weak family from demonstrated skills
    if not current_occupations:
        demo_ids = {s["skill_id"] for s in demonstrated_skills}
        for occ_id, occ in all_occupations().items():
            mand = set(occ.get("mandatory_skills") or [])
            if not mand:
                continue
            if occ.get("any_of_mandatory"):
                hit = bool(mand & demo_ids)
            else:
                hit = mand.issubset(demo_ids)
            if hit:
                previous_occupations.append(
                    {
                        "occupation_id": occ_id,
                        "name": occ["name"],
                        "family": occ.get("family"),
                        "match_basis": "demonstrated_skills",
                        "note": "Suggested from demonstrated skills only — verify with candidate",
                    }
                )
                if len(previous_occupations) >= 3:
                    break

    industries: list[str] = []
    for token, label in (
        ("fintech", "Fintech"),
        ("payments", "Payments"),
        ("healthcare", "Healthcare"),
        ("hospital", "Healthcare"),
        ("logistics", "Logistics"),
        ("ecommerce", "E-commerce"),
        ("edtech", "Education technology"),
    ):
        if token in text_blob.lower() and label not in industries:
            industries.append(label)

    return {
        "current_occupations": current_occupations,
        "related_occupation_hints": previous_occupations,
        "matched_occupation_ids": matched_ids,
        "roles": roles,
        "demonstrated_skills": demonstrated_skills,
        "claimed_skills": claimed_skills,
        "supported_skills": supported_skills,
        "transferable_skills": transferable_skills,
        "education": education,
        "certifications": certifications,
        "projects": projects,
        "tools_and_technologies": sorted({*(s["display_name"] for s in demonstrated_skills), *tools}),
        "industry_exposure": industries,
        "seniority_evidence": {
            "title_seniority_words_present": seniority_evidence,
            "leadership_verbs_present": leadership_evidence,
            "title_alone_insufficient": title_seniority_only or (seniority_evidence and not leadership_evidence),
            "note": "A job title alone does not establish seniority.",
        },
        "management_leadership_evidence": {
            "present": leadership_evidence,
            "note": "Based on responsibility language in facts — not inferred from title prestige.",
        },
        "evidence_edge_count": len(edges),
        "limitations": [
            "Absence of evidence does not prove absence of ability.",
            "Career gaps are not penalised.",
            "Certifications do not establish professional competence.",
            "University prestige is not used.",
            "Protected attributes are not used.",
        ],
        "career_gaps_penalised": False,
        "gap_penalty_forbidden": _GAP_PENALTY_FORBIDDEN,
    }


def skill_index(profile: dict[str, Any]) -> dict[str, str]:
    """skill_id -> best classification for gap mapping."""
    out: dict[str, str] = {}
    for bucket, cls_default in (
        ("demonstrated_skills", None),
        ("claimed_skills", "explicitly_claimed"),
        ("supported_skills", None),
        ("transferable_skills", "inferred_transferable"),
    ):
        for s in profile.get(bucket) or []:
            sid = s["skill_id"]
            out[sid] = s.get("classification") or cls_default or "unknown_or_insufficient"
    return out
