"""Map job requirements to candidate RI evidence (evidence-map-1.0.0)."""

from __future__ import annotations

from typing import Any

from app.modules.job_specific_ri.versions import EVIDENCE_MAP_VERSION
from app.modules.resume_intelligence_v2.normalize import relationship_between
from app.modules.resume_intelligence_v2.taxonomy import get_skill

CLASSIFICATIONS = (
    "demonstrated_employment",
    "demonstrated_project",
    "explicitly_claimed",
    "supported_education",
    "supported_certification",
    "transferable_evidence",
    "partial_evidence",
    "no_evidence_found",
    "ambiguous_or_conflicting",
)


def _index_candidate_skills(evidence: dict[str, Any]) -> dict[str, dict[str, Any]]:
    by_id: dict[str, dict[str, Any]] = {}
    for s in evidence.get("skills") or []:
        sid = s.get("skill_id")
        if sid:
            by_id[sid] = s
    for inf in evidence.get("inferred_transferable") or []:
        sid = inf.get("skill_id")
        if sid and sid not in by_id:
            by_id[sid] = {
                **inf,
                "bucket": "transferable_inferred",
                "classifications": ["inferred_transferable"],
            }
    return by_id


def _best_classification(skill: dict[str, Any]) -> str:
    classes = set(skill.get("classifications") or [])
    review = skill.get("candidate_review")
    if review == "rejected" or skill.get("bucket") == "rejected_by_candidate":
        return "no_evidence_found"
    if "demonstrated_employment" in classes:
        return "demonstrated_employment"
    if "demonstrated_project" in classes:
        return "demonstrated_project"
    if "supported_certification" in classes:
        return "supported_certification"
    if "supported_education" in classes:
        return "supported_education"
    if "inferred_transferable" in classes or skill.get("bucket") == "transferable_inferred":
        return "transferable_evidence"
    if "explicitly_claimed" in classes or skill.get("bucket") == "claimed":
        return "explicitly_claimed"
    if skill.get("bucket") == "demonstrated":
        return "demonstrated_employment"
    return "partial_evidence"


def _evidence_refs(skill: dict[str, Any]) -> list[dict[str, Any]]:
    refs: list[dict[str, Any]] = []
    for e in skill.get("evidence") or []:
        refs.append(
            {
                "evidence_id": e.get("evidence_id"),
                "supporting_text": e.get("supporting_text"),
                "source_type": e.get("source_type"),
                "classification": e.get("classification"),
                "evidence_confidence": e.get("evidence_confidence"),
            }
        )
    return refs[:8]


def _map_skill_requirement(
    req: dict[str, Any],
    by_id: dict[str, dict[str, Any]],
) -> dict[str, Any]:
    sid = req.get("skill_id")
    if not sid:
        return {
            "classification": "ambiguous_or_conflicting",
            "relationship_type": "unmapped_requirement",
            "explanation": "Requirement could not be mapped to a canonical skill — review manually",
            "confidence": 0.2,
            "candidate_evidence": [],
            "note": "No evidence found does not mean the candidate lacks the skill",
        }

    direct = by_id.get(sid)
    if direct:
        cls = _best_classification(direct)
        if cls == "no_evidence_found":
            return {
                "classification": "no_evidence_found",
                "relationship_type": "rejected_by_candidate",
                "explanation": "You previously rejected this skill on your resume insights",
                "confidence": 0.9,
                "candidate_evidence": [],
                "candidate_skill_id": sid,
                "candidate_review": "rejected",
            }
        conf = float(direct.get("max_evidence_confidence") or 0.5)
        return {
            "classification": cls,
            "relationship_type": "exact",
            "explanation": _explain(cls, req.get("display_name") or sid),
            "confidence": conf,
            "candidate_evidence": _evidence_refs(direct),
            "candidate_skill_id": sid,
            "candidate_review": direct.get("candidate_review"),
            "note": "Confidence is not proficiency. Certification does not prove practical competence."
            if cls.startswith("supported_")
            else "Confidence is not proficiency",
        }

    # Related / transferable from demonstrated skills
    related_hits: list[tuple[str, str, dict[str, Any]]] = []
    for cid, skill in by_id.items():
        if skill.get("candidate_review") == "rejected":
            continue
        rel = relationship_between(cid, sid)
        rec = get_skill(cid) or {}
        if rel == "related" or sid in (rec.get("related") or []):
            related_hits.append(("related", cid, skill))
        elif rel == "transferable" or sid in (rec.get("transferable_to") or []):
            related_hits.append(("transferable", cid, skill))
        elif cid in ((get_skill(sid) or {}).get("related") or []):
            related_hits.append(("related", cid, skill))

    if related_hits:
        # Prefer demonstrated support
        related_hits.sort(
            key=lambda x: (
                0 if "demonstrated" in (x[2].get("bucket") or "") else 1,
                0 if x[0] == "transferable" else 1,
            )
        )
        kind, cid, skill = related_hits[0]
        if kind == "transferable" or _best_classification(skill) == "transferable_evidence":
            cls = "transferable_evidence"
        else:
            cls = "partial_evidence"
        return {
            "classification": cls,
            "relationship_type": kind,
            "explanation": (
                f"Related evidence via {skill.get('display_name') or cid} — "
                "not an exact match for this requirement"
            ),
            "confidence": 0.45,
            "candidate_evidence": _evidence_refs(skill),
            "candidate_skill_id": cid,
            "supporting_skill_ids": [h[1] for h in related_hits[:5]],
            "note": "Related skills do not become exact matches",
        }

    return {
        "classification": "no_evidence_found",
        "relationship_type": "none",
        "explanation": (
            f"No resume evidence found for {req.get('display_name') or sid}. "
            "This does not prove you lack the skill — only that it is not evidenced yet."
        ),
        "confidence": 0.0,
        "candidate_evidence": [],
        "note": "No evidence found does not mean the candidate lacks the skill",
    }


def _explain(cls: str, name: str) -> str:
    if cls == "demonstrated_employment":
        return f"Demonstrated in employment evidence for {name}"
    if cls == "demonstrated_project":
        return f"Demonstrated in project evidence for {name}"
    if cls == "explicitly_claimed":
        return f"Claimed on your resume for {name} — not yet demonstrated in work bullets"
    if cls == "supported_education":
        return f"Education supports {name} — does not prove hands-on competence"
    if cls == "supported_certification":
        return f"Certification supports {name} — does not prove hands-on competence"
    if cls == "transferable_evidence":
        return f"Transferable evidence may relate to {name} — labelled, not proven"
    if cls == "partial_evidence":
        return f"Partial or related evidence for {name}"
    return f"Ambiguous evidence for {name}"


def _map_non_skill(req: dict[str, Any], facts: list[Any]) -> dict[str, Any]:
    kind = req.get("kind")
    text = (req.get("original_text") or req.get("display_text") or "").lower()
    fact_hits: list[dict[str, Any]] = []
    for i, f in enumerate(facts or []):
        if not isinstance(f, dict):
            continue
        val = str(f.get("value") or f.get("text") or "").lower()
        fkind = str(f.get("kind") or "").lower()
        if kind == "education" and fkind in ("education", "degree") and val:
            fact_hits.append({"fact_index": i, "supporting_text": f.get("value") or f.get("text")})
        elif kind == "certification" and fkind in ("certification", "cert") and val:
            fact_hits.append({"fact_index": i, "supporting_text": f.get("value") or f.get("text")})
        elif kind == "experience" and fkind in ("experience", "role", "employment") and val:
            fact_hits.append({"fact_index": i, "supporting_text": f.get("value") or f.get("text")})
        elif kind in ("location", "work_arrangement", "eligibility"):
            # Candidate prefs may live in profile — facts alone often lack this
            continue

    if fact_hits:
        return {
            "classification": "partial_evidence",
            "relationship_type": "fact_overlap",
            "explanation": f"Possible overlap with your resume facts for this {kind} requirement",
            "confidence": 0.4,
            "candidate_evidence": fact_hits[:5],
            "note": "Does not confirm eligibility or work authorisation",
        }

    if kind in ("location", "work_arrangement", "eligibility"):
        return {
            "classification": "ambiguous_or_conflicting",
            "relationship_type": "constraint",
            "explanation": (
                "This is a posting constraint. Confirm it matches your preferences — "
                "we never infer work authorisation from nationality."
            ),
            "confidence": 0.0,
            "candidate_evidence": [],
        }

    if kind == "responsibility":
        return {
            "classification": "no_evidence_found",
            "relationship_type": "responsibility",
            "explanation": "Responsibilities are not treated as mandatory skill requirements",
            "confidence": 0.0,
            "candidate_evidence": [],
            "note": "No evidence found does not mean the candidate lacks the skill",
        }

    return {
        "classification": "no_evidence_found",
        "relationship_type": "none",
        "explanation": f"No resume evidence found for this {kind} requirement",
        "confidence": 0.0,
        "candidate_evidence": [],
        "note": "No evidence found does not mean the candidate lacks the skill",
    }


def map_requirements_to_evidence(
    requirements: list[dict[str, Any]],
    evidence: dict[str, Any],
    facts: list[Any] | None = None,
) -> list[dict[str, Any]]:
    by_id = _index_candidate_skills(evidence)
    mapped: list[dict[str, Any]] = []
    for req in requirements:
        if req.get("kind") == "skill" and req.get("skill_id"):
            mapping = _map_skill_requirement(req, by_id)
        elif req.get("kind") == "skill":
            mapping = {
                "classification": "ambiguous_or_conflicting",
                "relationship_type": "unmapped_requirement",
                "explanation": "Skill requirement text did not map to the taxonomy",
                "confidence": 0.2,
                "candidate_evidence": [],
            }
        else:
            mapping = _map_non_skill(req, facts or [])
        mapped.append(
            {
                **req,
                "mapping": {
                    "version": EVIDENCE_MAP_VERSION,
                    "requirement_id": req["requirement_id"],
                    **mapping,
                },
            }
        )
    return mapped
