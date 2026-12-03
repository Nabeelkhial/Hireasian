"""Deterministic job requirement extraction (req-extract-1.0.0).

Structured fields first. Description text only via section-aware taxonomy hits.
Never converts every keyword into a mandatory requirement.
"""

from __future__ import annotations

import hashlib
import re
from typing import Any

from app.modules.job_specific_ri.versions import REQUIREMENT_EXTRACTION_VERSION
from app.modules.resume_intelligence_v2.normalize import normalize_skill_term
from app.modules.resume_intelligence_v2.taxonomy import all_skills

# Section headers → priority for skills found inside
_SECTION_RULES: list[tuple[re.Pattern[str], str]] = [
    (re.compile(r"^\s*(must[\s-]?haves?|required|requirements|you must|mandatory)\b", re.I), "mandatory"),
    (re.compile(r"^\s*(nice[\s-]?to[\s-]?haves?|preferred|preferences|bonus|plus)\b", re.I), "preferred"),
    (re.compile(r"^\s*(responsibilities|what you.?ll do|about the role|the role)\b", re.I), "responsibility"),
    (re.compile(r"^\s*(qualifications|what we.?re looking for|about you)\b", re.I), "mandatory"),
]

_YEARS_RE = re.compile(
    r"(\d+)\+?\s*(?:years?|yrs?)(?:\s+of)?\s+(?:experience|exp)?(?:\s+(?:in|with)\s+([A-Za-z0-9+.#/\- ]{2,40}))?",
    re.I,
)
_EDU_RE = re.compile(
    r"\b(bachelor'?s?|master'?s?|phd|doctorate|degree|b\.?s\.?|m\.?s\.?|mba)\b([^.\n]{0,60})",
    re.I,
)
_CERT_RE = re.compile(
    r"\b(certified|certification|certificate|aws certified|pmp|cissp|cpa)\b([^.\n]{0,40})",
    re.I,
)


def _req_id(kind: str, key: str) -> str:
    digest = hashlib.sha256(f"{kind}:{key}".encode("utf-8")).hexdigest()[:12]
    return f"req_{kind}_{digest}"


def _norm_list(values: Any) -> list[str]:
    if not isinstance(values, list):
        return []
    out: list[str] = []
    seen: set[str] = set()
    for v in values:
        s = str(v).strip()
        if not s:
            continue
        k = s.lower()
        if k not in seen:
            seen.add(k)
            out.append(s)
    return out


def _skill_from_term(term: str) -> dict[str, Any] | None:
    norm = normalize_skill_term(term)
    if not norm.get("ok") or not norm.get("skill_id"):
        return None
    if norm.get("tier") in ("ambiguous", "unresolved"):
        return None
    return {
        "skill_id": norm["skill_id"],
        "display_name": norm.get("display_name") or term,
        "mapping_tier": norm.get("tier"),
        "mapping_confidence": float(norm.get("mapping_confidence") or 0),
    }


def _alias_terms() -> list[tuple[str, str]]:
    """Longest-first (name, skill_id) for scanning section text."""
    items: list[tuple[str, str]] = []
    for sid, rec in all_skills().items():
        items.append((str(rec["name"]), sid))
        for alias in rec.get("aliases") or []:
            items.append((str(alias), sid))
    items.sort(key=lambda x: len(x[0]), reverse=True)
    return items


_ALIAS_TERMS = _alias_terms()


def _find_skills_in_text(text: str) -> list[dict[str, Any]]:
    """Token-boundary taxonomy hits only — not substring-in-word."""
    found: list[dict[str, Any]] = []
    seen: set[str] = set()
    lower = text.lower()
    for term, sid in _ALIAS_TERMS:
        t = term.lower().strip()
        if len(t) < 2 or sid in seen:
            continue
        # Word-boundary-ish: not alphanumeric on either side
        pattern = re.compile(rf"(?<![a-z0-9]){re.escape(t)}(?![a-z0-9])", re.I)
        m = pattern.search(lower)
        if not m:
            continue
        seen.add(sid)
        rec = all_skills().get(sid) or {}
        found.append(
            {
                "skill_id": sid,
                "display_name": rec.get("name") or term,
                "original_term": text[m.start() : m.end()] if m.end() <= len(text) else term,
                "span_start": m.start(),
                "span_end": m.end(),
                "mapping_tier": "section_taxonomy",
                "mapping_confidence": 0.85,
            }
        )
    return found


def _split_sections(description: str) -> list[tuple[str, str, int]]:
    """Return list of (priority, section_text, offset). Default body is not scanned for skills."""
    if not description or not description.strip():
        return []
    lines = description.splitlines()
    sections: list[tuple[str, list[str], int]] = []
    current_priority: str | None = None
    current_lines: list[str] = []
    current_offset = 0
    offset = 0
    for line in lines:
        matched_priority = None
        for pat, pri in _SECTION_RULES:
            if pat.search(line):
                matched_priority = pri
                break
        if matched_priority is not None:
            if current_priority and current_lines:
                sections.append((current_priority, current_lines, current_offset))
            current_priority = matched_priority
            current_lines = [line]
            current_offset = offset
        elif current_priority is not None:
            current_lines.append(line)
        offset += len(line) + 1
    if current_priority and current_lines:
        sections.append((current_priority, current_lines, current_offset))
    return [(p, "\n".join(ls), off) for p, ls, off in sections]


def extract_job_requirements(job: Any) -> dict[str, Any]:
    """Extract requirements from a Job ORM object or dict-like.

    Returns { version, requirements: [...], limitations: [...] }.
    """
    def g(name: str, default: Any = None) -> Any:
        if isinstance(job, dict):
            return job.get(name, default)
        return getattr(job, name, default)

    requirements: list[dict[str, Any]] = []
    limitations: list[str] = []
    seen_keys: set[str] = set()

    def add(req: dict[str, Any]) -> None:
        key = req.get("dedupe_key") or req["requirement_id"]
        if key in seen_keys:
            return
        seen_keys.add(key)
        requirements.append(req)

    # 1. Structured required skills
    for skill in _norm_list(g("skills")):
        hit = _skill_from_term(skill)
        rid = _req_id("skill", (hit or {}).get("skill_id") or skill.lower())
        add(
            {
                "requirement_id": rid,
                "kind": "skill",
                "priority": "mandatory",
                "origin": "explicit_employer_list",
                "display_text": skill,
                "original_text": skill,
                "source_field": "skills",
                "skill_id": (hit or {}).get("skill_id"),
                "display_name": (hit or {}).get("display_name") or skill,
                "mapping_tier": (hit or {}).get("mapping_tier") or "unresolved",
                "mapping_confidence": (hit or {}).get("mapping_confidence", 0.5),
                "dedupe_key": f"skill:{(hit or {}).get('skill_id') or skill.lower()}",
            }
        )

    # 2. Preferred skills
    for skill in _norm_list(g("preferred_skills")):
        hit = _skill_from_term(skill)
        rid = _req_id("pref_skill", (hit or {}).get("skill_id") or skill.lower())
        add(
            {
                "requirement_id": rid,
                "kind": "skill",
                "priority": "preferred",
                "origin": "explicit_employer_list",
                "display_text": skill,
                "original_text": skill,
                "source_field": "preferred_skills",
                "skill_id": (hit or {}).get("skill_id"),
                "display_name": (hit or {}).get("display_name") or skill,
                "mapping_tier": (hit or {}).get("mapping_tier") or "unresolved",
                "mapping_confidence": (hit or {}).get("mapping_confidence", 0.5),
                "dedupe_key": f"skill:{(hit or {}).get('skill_id') or skill.lower()}",
            }
        )

    # 3. Qualifications JSON
    for q in _norm_list(g("qualifications")):
        kind = "qualification"
        if _CERT_RE.search(q):
            kind = "certification"
        elif _EDU_RE.search(q):
            kind = "education"
        elif _YEARS_RE.search(q):
            kind = "experience"
        rid = _req_id(kind, q.lower())
        add(
            {
                "requirement_id": rid,
                "kind": kind,
                "priority": "mandatory",
                "origin": "explicit_employer_list",
                "display_text": q,
                "original_text": q,
                "source_field": "qualifications",
                "skill_id": None,
                "display_name": q,
                "dedupe_key": f"{kind}:{q.lower()}",
            }
        )
        # Also pull taxonomy skills mentioned in the qualification string
        for hit in _find_skills_in_text(q):
            add(
                {
                    "requirement_id": _req_id("skill", hit["skill_id"]),
                    "kind": "skill",
                    "priority": "mandatory",
                    "origin": "explicit_employer_list",
                    "display_text": hit["display_name"],
                    "original_text": q,
                    "source_field": "qualifications",
                    "skill_id": hit["skill_id"],
                    "display_name": hit["display_name"],
                    "mapping_tier": hit["mapping_tier"],
                    "mapping_confidence": hit["mapping_confidence"],
                    "dedupe_key": f"skill:{hit['skill_id']}",
                }
            )

    # 4. Responsibilities JSON — never mandatory
    for r in _norm_list(g("responsibilities")):
        rid = _req_id("responsibility", r.lower())
        add(
            {
                "requirement_id": rid,
                "kind": "responsibility",
                "priority": "responsibility",
                "origin": "responsibility",
                "display_text": r,
                "original_text": r,
                "source_field": "responsibilities",
                "skill_id": None,
                "display_name": r[:80],
                "dedupe_key": f"responsibility:{r.lower()[:80]}",
            }
        )

    # 5. Location / work arrangement constraints (explicit fields only)
    workplace = g("workplace_type")
    if workplace:
        add(
            {
                "requirement_id": _req_id("constraint", f"workplace:{workplace}"),
                "kind": "work_arrangement",
                "priority": "mandatory",
                "origin": "explicit_employer_list",
                "display_text": f"Work arrangement: {workplace}",
                "original_text": str(workplace),
                "source_field": "workplace_type",
                "skill_id": None,
                "display_name": str(workplace),
                "dedupe_key": f"constraint:workplace:{workplace}",
            }
        )
    location = g("location")
    if location and str(location).strip():
        add(
            {
                "requirement_id": _req_id("constraint", f"location:{str(location).lower()}"),
                "kind": "location",
                "priority": "mandatory",
                "origin": "explicit_employer_list",
                "display_text": f"Location: {location}",
                "original_text": str(location),
                "source_field": "location",
                "skill_id": None,
                "display_name": str(location),
                "dedupe_key": f"constraint:location:{str(location).lower()}",
            }
        )
    eligible = g("eligible_countries")
    if isinstance(eligible, list) and eligible:
        text = ", ".join(str(c) for c in eligible)
        add(
            {
                "requirement_id": _req_id("constraint", f"eligible:{text.lower()}"),
                "kind": "eligibility",
                "priority": "mandatory",
                "origin": "explicit_employer_list",
                "display_text": f"Eligible countries: {text}",
                "original_text": text,
                "source_field": "eligible_countries",
                "skill_id": None,
                "display_name": text,
                "note": "Eligibility is explicit on the posting — never inferred from nationality",
                "dedupe_key": f"constraint:eligible:{text.lower()}",
            }
        )

    # 6. Description sections only
    description = g("description_text") or ""
    if not str(description).strip():
        limitations.append("Job has little or no description text for section-based extraction")
    sections = _split_sections(str(description))
    if str(description).strip() and not sections:
        limitations.append(
            "No labelled Requirements/Preferred/Responsibilities sections — "
            "skills taken only from structured fields"
        )
    for priority, section_text, offset in sections:
        # Years / education / cert phrases
        for m in _YEARS_RE.finditer(section_text):
            phrase = m.group(0).strip()
            domain = (m.group(2) or "").strip()
            rid = _req_id("experience", phrase.lower())
            add(
                {
                    "requirement_id": rid,
                    "kind": "experience",
                    "priority": priority if priority != "responsibility" else "preferred",
                    "origin": "explicit_section" if priority != "responsibility" else "responsibility",
                    "display_text": phrase,
                    "original_text": phrase,
                    "source_field": "description_text",
                    "span_start": offset + m.start(),
                    "span_end": offset + m.end(),
                    "skill_id": None,
                    "display_name": phrase,
                    "domain_hint": domain or None,
                    "dedupe_key": f"experience:{phrase.lower()}",
                }
            )
        for m in _EDU_RE.finditer(section_text):
            phrase = (m.group(0) or "").strip()
            if len(phrase) < 4:
                continue
            rid = _req_id("education", phrase.lower())
            add(
                {
                    "requirement_id": rid,
                    "kind": "education",
                    "priority": "mandatory" if priority == "mandatory" else "preferred",
                    "origin": "explicit_section",
                    "display_text": phrase[:120],
                    "original_text": phrase[:200],
                    "source_field": "description_text",
                    "span_start": offset + m.start(),
                    "span_end": offset + m.end(),
                    "skill_id": None,
                    "display_name": phrase[:80],
                    "dedupe_key": f"education:{phrase.lower()[:80]}",
                }
            )
        for hit in _find_skills_in_text(section_text):
            pri = priority
            origin = "explicit_section"
            if priority == "responsibility":
                origin = "responsibility"
            add(
                {
                    "requirement_id": _req_id("skill", hit["skill_id"]),
                    "kind": "skill",
                    "priority": pri,
                    "origin": origin,
                    "display_text": hit["display_name"],
                    "original_text": hit.get("original_term") or hit["display_name"],
                    "source_field": "description_text",
                    "span_start": offset + int(hit.get("span_start") or 0),
                    "span_end": offset + int(hit.get("span_end") or 0),
                    "skill_id": hit["skill_id"],
                    "display_name": hit["display_name"],
                    "mapping_tier": hit["mapping_tier"],
                    "mapping_confidence": hit["mapping_confidence"],
                    "dedupe_key": f"skill:{hit['skill_id']}",
                }
            )

    if not any(r["kind"] == "skill" for r in requirements):
        limitations.append("No structured or section-extracted skill requirements found")

    return {
        "version": REQUIREMENT_EXTRACTION_VERSION,
        "requirements": requirements,
        "limitations": limitations,
        "counts": {
            "total": len(requirements),
            "mandatory": sum(1 for r in requirements if r["priority"] == "mandatory"),
            "preferred": sum(1 for r in requirements if r["priority"] == "preferred"),
            "responsibility": sum(1 for r in requirements if r["priority"] == "responsibility"),
        },
    }


def job_description_fingerprint(job: Any) -> str:
    """Hash of description + structured requirement inputs for stale detection."""
    import json

    def g(name: str, default: Any = None) -> Any:
        if isinstance(job, dict):
            return job.get(name, default)
        return getattr(job, name, default)

    payload = {
        "description_text": g("description_text") or "",
        "description_hash": g("description_hash") or g("content_hash") or "",
        "skills": _norm_list(g("skills")),
        "preferred_skills": _norm_list(g("preferred_skills")),
        "qualifications": _norm_list(g("qualifications")),
        "responsibilities": _norm_list(g("responsibilities")),
        "workplace_type": g("workplace_type"),
        "location": g("location"),
        "eligible_countries": g("eligible_countries") or [],
    }
    blob = json.dumps(payload, sort_keys=True, ensure_ascii=False)
    return "sha256:" + hashlib.sha256(blob.encode("utf-8")).hexdigest()
