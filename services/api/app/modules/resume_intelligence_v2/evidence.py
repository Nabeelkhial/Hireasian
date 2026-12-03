"""Evidence-backed skill extraction from resume_facts."""

from __future__ import annotations

import hashlib
import re
from typing import Any

from app.modules.profile.facts import normalize_facts
from app.modules.resume_intelligence_v2.normalize import normalize_skill_term, relationship_between
from app.modules.resume_intelligence_v2.taxonomy import get_skill
from app.modules.resume_intelligence_v2.versions import EVIDENCE_VERSION

_SKILL_SPLIT = re.compile(r"[,;/|•]+|\band\b", re.I)

# Soft transferable: if CRM + onboarding demonstrated, suggest product ops as inferred
_TRANSFER_HINTS = [
    (
        {"ha_skill_crm", "ha_skill_customer_success", "ha_skill_data_analysis"},
        "ha_skill_product_operations",
        "CRM/onboarding/analytics evidence may transfer toward Product operations",
    ),
]


def _fact_ref(i: int, f: dict[str, Any]) -> str:
    if f.get("fact_id"):
        return str(f["fact_id"])
    raw = f"{f.get('kind')}|{f.get('value') or f.get('text')}"
    return f"idx:{i}:{hashlib.sha256(raw.encode()).hexdigest()[:12]}"


def _dedupe_key(candidate_key: str, skill_id: str, text: str, classification: str) -> str:
    """Collapse identical supporting text + skill + classification (prevents multi-count)."""
    blob = f"{candidate_key}|{skill_id}|{classification}|{text.strip().lower()}"
    return hashlib.sha256(blob.encode()).hexdigest()


def _split_skill_blob(value: str) -> list[str]:
    parts = [p.strip() for p in _SKILL_SPLIT.split(value) if p.strip()]
    return parts if parts else [value.strip()]


_NEGATION_WINDOW = re.compile(
    r"(?i)(?:\bno\b|\bnot\b|\bwithout\b|\bnever\b|\bnothing\b)\s+(?:[\w./+#\-]+\s+){0,3}$"
)

# Mentions that must not become demonstrated (or any) skill evidence.
# Patterns are intentionally conservative — prefer under-extraction over false proficiency.
_NON_HANDS_ON_CLAUSE = re.compile(
    r"(?i)(?:"
    r"no experience with|"
    r"never (?:used|worked with|touched)|"
    r"familiar with (?:the )?concept of|"
    r"basic (?:understanding|knowledge|familiarity) of|"
    r"interested in learning|"
    r"(?:want|hoping|looking|eager) to learn|"
    r"seeking (?:a )?role in|"
    r"aspiring to|"
    r"exposure to|"
    r"managed (?:a |the )?team that (?:used|uses|was using)|"
    r"(?:my|the) team (?:used|uses|was using)|"
    r"worked alongside (?:the )?(?:[\w./+#\-]+\s+){0,4}team|"
    r"collaborated with (?:the )?(?:[\w./+#\-]+\s+){0,4}(?:team|engineers|developers)|"
    r"supported (?:the )?(?:[\w./+#\-]+\s+){0,3}team (?:that|who) (?:used|uses)"
    r").{0,80}"
)


def _is_negated_mention(text_lower: str, start: int) -> bool:
    """True when a skill phrase is preceded by simple negation (e.g. 'no React mentioned')."""
    window = text_lower[max(0, start - 48) : start]
    return bool(_NEGATION_WINDOW.search(window))


def _is_non_hands_on_mention(text_lower: str, start: int, end: int) -> bool:
    """True when the mention sits inside a non-hands-on / non-claim clause."""
    # Expand a local window around the match and test clause patterns.
    left = max(0, start - 72)
    right = min(len(text_lower), end + 24)
    window = text_lower[left:right]
    if _NON_HANDS_ON_CLAUSE.search(window):
        return True
    # Also catch when the clause starts earlier and includes this span.
    prefix = text_lower[max(0, start - 100) : end]
    return bool(_NON_HANDS_ON_CLAUSE.search(prefix))


def _terms_from_text(text: str, *, allow_non_hands_on: bool = False) -> list[str]:
    """Pull known skill phrases from free text without inventing.

    Skips negated and non-hands-on mentions by default so phrases like
    'no React mentioned', 'interested in learning Rust', or
    'managed a team that used Python' do not become demonstrated evidence.
    """
    from app.modules.resume_intelligence_v2.taxonomy import all_skills

    low = text.lower()
    found: list[str] = []
    for rec in all_skills().values():
        candidates = [rec["name"], *(rec.get("aliases") or [])]
        for c in candidates:
            cl = c.lower()
            if len(cl) < 3:
                continue
            # Prefer longer phrases first is handled by iterating aliases; require
            # token boundaries so "api" does not match inside "FastAPI".
            for m in re.finditer(re.escape(cl), low):
                pos, end = m.start(), m.end()
                before = low[pos - 1] if pos > 0 else " "
                after = low[end] if end < len(low) else " "
                if before.isalnum() or after.isalnum():
                    continue
                if _is_negated_mention(low, pos):
                    continue
                if not allow_non_hands_on and _is_non_hands_on_mention(low, pos, end):
                    continue
                found.append(c)
                break
    return found


def build_skill_evidence(
    facts: list[Any],
    *,
    candidate_key: str = "cand",
) -> dict[str, Any]:
    facts_n = normalize_facts(facts)
    edges: list[dict[str, Any]] = []
    seen_dedupe: set[str] = set()

    def add_edge(**kwargs: Any) -> None:
        dk = kwargs["dedupe_key"]
        if dk in seen_dedupe:
            return
        seen_dedupe.add(dk)
        edges.append(kwargs)

    for i, f in enumerate(facts_n):
        kind = str(f.get("kind") or "").lower()
        value = str(f.get("value") or "")
        confirmed = bool(f.get("confirmed"))
        source = str(f.get("source") or "resume")
        ref = _fact_ref(i, f)
        reliability = {
            "user_entered": 0.95,
            "resume": 0.85,
            "linkedin_import": 0.75,
            "ai_guessed": 0.35,
        }.get(source, 0.5)

        if kind in ("skill", "skills"):
            for term in _split_skill_blob(value):
                norm = normalize_skill_term(term)
                if not norm.get("skill_id"):
                    continue
                cls = "explicitly_claimed"
                if confirmed:
                    # confirmation is orthogonal flag
                    pass
                add_edge(
                    evidence_id=hashlib.sha256(f"{ref}:{norm['skill_id']}:claimed".encode()).hexdigest()[:16],
                    skill_id=norm["skill_id"],
                    display_name=norm["display_name"],
                    original_term=norm["original_term"],
                    fact_ref=ref,
                    fact_index=i,
                    source_type="declared",
                    supporting_text=value[:300],
                    classification=cls,
                    evidence_confidence=min(0.7, float(norm["mapping_confidence"]) * reliability),
                    source_reliability=reliability,
                    mapping_tier=norm["tier"],
                    mapping_confidence=norm["mapping_confidence"],
                    external_mappings=norm.get("external_mappings") or [],
                    candidate_confirmation="confirmed" if confirmed else "unreviewed",
                    needs_review=bool(norm.get("needs_review") or norm.get("tier") == "ambiguous"),
                    unmapped=bool(norm.get("unmapped")),
                    dedupe_key=_dedupe_key(candidate_key, norm["skill_id"], value, cls),
                )

        elif kind in ("role", "experience", "employment"):
            source_type = "employment"
            for term in _terms_from_text(value):
                norm = normalize_skill_term(term)
                if not norm.get("skill_id") or norm.get("tier") == "ambiguous":
                    continue
                add_edge(
                    evidence_id=hashlib.sha256(f"{ref}:{norm['skill_id']}:emp".encode()).hexdigest()[:16],
                    skill_id=norm["skill_id"],
                    display_name=norm["display_name"],
                    original_term=norm["original_term"],
                    fact_ref=ref,
                    fact_index=i,
                    source_type=source_type,
                    supporting_text=value[:300],
                    classification="demonstrated_employment",
                    evidence_confidence=min(0.9, float(norm["mapping_confidence"]) * reliability + 0.05),
                    source_reliability=reliability,
                    mapping_tier=norm["tier"],
                    mapping_confidence=norm["mapping_confidence"],
                    external_mappings=norm.get("external_mappings") or [],
                    candidate_confirmation="confirmed" if confirmed else "unreviewed",
                    needs_review=bool(norm.get("needs_review")),
                    unmapped=bool(norm.get("unmapped")),
                    dedupe_key=_dedupe_key(
                        candidate_key, norm["skill_id"], value, "demonstrated_employment"
                    ),
                )

        elif kind == "project":
            for term in _terms_from_text(value):
                norm = normalize_skill_term(term)
                if not norm.get("skill_id"):
                    continue
                add_edge(
                    evidence_id=hashlib.sha256(f"{ref}:{norm['skill_id']}:proj".encode()).hexdigest()[:16],
                    skill_id=norm["skill_id"],
                    display_name=norm["display_name"],
                    original_term=norm["original_term"],
                    fact_ref=ref,
                    fact_index=i,
                    source_type="project",
                    supporting_text=value[:300],
                    classification="demonstrated_project",
                    evidence_confidence=min(0.85, float(norm["mapping_confidence"]) * reliability),
                    source_reliability=reliability,
                    mapping_tier=norm["tier"],
                    mapping_confidence=norm["mapping_confidence"],
                    external_mappings=norm.get("external_mappings") or [],
                    candidate_confirmation="confirmed" if confirmed else "unreviewed",
                    needs_review=bool(norm.get("needs_review")),
                    unmapped=bool(norm.get("unmapped")),
                    dedupe_key=_dedupe_key(
                        candidate_key, norm["skill_id"], value, "demonstrated_project"
                    ),
                )

        elif kind in ("degree", "education"):
            for term in _terms_from_text(value):
                norm = normalize_skill_term(term)
                if not norm.get("skill_id"):
                    continue
                add_edge(
                    evidence_id=hashlib.sha256(f"{ref}:{norm['skill_id']}:edu".encode()).hexdigest()[:16],
                    skill_id=norm["skill_id"],
                    display_name=norm["display_name"],
                    original_term=norm["original_term"],
                    fact_ref=ref,
                    fact_index=i,
                    source_type="education",
                    supporting_text=value[:300],
                    classification="supported_education",
                    evidence_confidence=0.45,
                    source_reliability=reliability,
                    mapping_tier=norm["tier"],
                    mapping_confidence=norm["mapping_confidence"],
                    external_mappings=norm.get("external_mappings") or [],
                    candidate_confirmation="unreviewed",
                    needs_review=True,
                    unmapped=bool(norm.get("unmapped")),
                    dedupe_key=_dedupe_key(
                        candidate_key, norm["skill_id"], value, "supported_education"
                    ),
                    note="Education support is not professional demonstration",
                )

        elif kind in ("certification", "certificate", "cert"):
            for term in _terms_from_text(value) or [value]:
                norm = normalize_skill_term(term)
                if not norm.get("skill_id"):
                    # still record certification as weak support using unmapped
                    norm = normalize_skill_term(value)
                if not norm.get("skill_id"):
                    continue
                add_edge(
                    evidence_id=hashlib.sha256(f"{ref}:{norm['skill_id']}:cert".encode()).hexdigest()[:16],
                    skill_id=norm["skill_id"],
                    display_name=norm["display_name"],
                    original_term=norm["original_term"],
                    fact_ref=ref,
                    fact_index=i,
                    source_type="certification",
                    supporting_text=value[:300],
                    classification="supported_certification",
                    evidence_confidence=0.4,
                    source_reliability=reliability,
                    mapping_tier=norm["tier"],
                    mapping_confidence=norm["mapping_confidence"],
                    external_mappings=norm.get("external_mappings") or [],
                    candidate_confirmation="unreviewed",
                    needs_review=True,
                    unmapped=bool(norm.get("unmapped")),
                    dedupe_key=_dedupe_key(
                        candidate_key, norm["skill_id"], value, "supported_certification"
                    ),
                    note="Certification does not prove practical competence",
                )

        elif kind == "summary":
            for term in _terms_from_text(value):
                norm = normalize_skill_term(term)
                if not norm.get("skill_id"):
                    continue
                add_edge(
                    evidence_id=hashlib.sha256(f"{ref}:{norm['skill_id']}:sum".encode()).hexdigest()[:16],
                    skill_id=norm["skill_id"],
                    display_name=norm["display_name"],
                    original_term=norm["original_term"],
                    fact_ref=ref,
                    fact_index=i,
                    source_type="summary",
                    supporting_text=value[:300],
                    classification="explicitly_claimed",
                    evidence_confidence=0.5,
                    source_reliability=reliability,
                    mapping_tier=norm["tier"],
                    mapping_confidence=norm["mapping_confidence"],
                    external_mappings=norm.get("external_mappings") or [],
                    candidate_confirmation="unreviewed",
                    needs_review=True,
                    unmapped=bool(norm.get("unmapped")),
                    dedupe_key=_dedupe_key(
                        candidate_key, norm["skill_id"], value, "explicitly_claimed"
                    ),
                    note="Summary mention is not project/employment demonstration",
                )

    # Aggregate per skill
    by_skill: dict[str, list[dict[str, Any]]] = {}
    for e in edges:
        by_skill.setdefault(e["skill_id"], []).append(e)

    skills_out: list[dict[str, Any]] = []
    demonstrated_ids: set[str] = set()
    for sid, evs in sorted(by_skill.items(), key=lambda x: x[0]):
        classes = {e["classification"] for e in evs}
        if "demonstrated_employment" in classes or "demonstrated_project" in classes:
            bucket = "demonstrated"
            demonstrated_ids.add(sid)
        elif "supported_certification" in classes or "supported_education" in classes:
            bucket = "supported_not_demonstrated"
        else:
            bucket = "claimed"
        # Prefer highest confidence edge
        top = max(evs, key=lambda e: float(e.get("evidence_confidence") or 0))
        skills_out.append(
            {
                "skill_id": sid,
                "display_name": top["display_name"],
                "bucket": bucket,
                "classifications": sorted(classes),
                "evidence": evs,
                "evidence_count": len(evs),
                "max_evidence_confidence": top["evidence_confidence"],
                "external_mappings": top.get("external_mappings") or [],
                "unmapped": any(e.get("unmapped") for e in evs),
                "needs_review": any(e.get("needs_review") for e in evs),
                "note": "Confidence is not proficiency",
            }
        )

    # Transferable inferences — labelled, never as demonstrated
    inferred: list[dict[str, Any]] = []
    for required, target, note in _TRANSFER_HINTS:
        if required & demonstrated_ids and target not in demonstrated_ids:
            if not get_skill(target):
                continue
            # avoid if already claimed strongly
            if any(s["skill_id"] == target for s in skills_out):
                continue
            rel_ok = any(relationship_between(d, target) == "transferable" for d in required)
            if not rel_ok and target not in {
                x for d in required for x in (get_skill(d) or {}).get("transferable_to") or []
            }:
                # still allow curated hint
                pass
            inferred.append(
                {
                    "skill_id": target,
                    "display_name": (get_skill(target) or {}).get("name") or target,
                    "bucket": "transferable_inferred",
                    "classification": "inferred_transferable",
                    "supporting_demonstrated_skills": sorted(required & demonstrated_ids),
                    "note": note,
                    "evidence": [],
                    "needs_review": True,
                }
            )

    return {
        "version": EVIDENCE_VERSION,
        "skills": skills_out,
        "inferred_transferable": inferred,
        "edge_count": len(edges),
        "duplicate_edges_suppressed": True,
    }
