"""Deterministic Resume Quality score (RQ-2.0.0) — document quality, not worth/employability."""

from __future__ import annotations

from typing import Any

from app.modules.profile.facts import normalize_facts
from app.modules.resume_intelligence_v2.versions import RULESET_VERSION

# Versioned weights (sum = 100)
WEIGHTS = {
    "content_completeness": 20,
    "achievement_specificity": 15,
    "evidence_strength": 20,
    "role_project_clarity": 15,
    "skills_evidence_quality": 15,
    "readability_structure": 10,
    "date_chronology_consistency": 5,
}


def _dim(
    key: str,
    score: float,
    explanation: str,
    *,
    evidence_refs: list[str] | None = None,
    recommendations: list[str] | None = None,
    limitations: list[str] | None = None,
    unavailable: bool = False,
) -> dict[str, Any]:
    mx = WEIGHTS[key]
    if unavailable:
        return {
            "key": key,
            "score": None,
            "max": mx,
            "explanation": explanation,
            "evidence_refs": evidence_refs or [],
            "recommendations": recommendations or [],
            "limitations": limitations or ["Dimension unavailable — not treated as zero proof of poor quality"],
            "unavailable": True,
        }
    capped = max(0.0, min(float(mx), float(score)))
    return {
        "key": key,
        "score": round(capped, 1),
        "max": mx,
        "explanation": explanation,
        "evidence_refs": evidence_refs or [],
        "recommendations": recommendations or [],
        "limitations": limitations or [],
        "unavailable": False,
    }


def score_resume_quality(
    *,
    facts: list[Any],
    evidence_result: dict[str, Any],
    chronology: dict[str, Any],
    resume_text: str | None = None,
) -> dict[str, Any]:
    facts_n = normalize_facts(facts)
    kinds = {str(f.get("kind") or "").lower() for f in facts_n}
    text = resume_text or ""

    # Insufficient evidence floor
    if len(facts_n) < 2:
        return {
            "ruleset_version": RULESET_VERSION,
            "score": None,
            "insufficient_evidence": True,
            "insufficient_reasons": ["Fewer than 2 resume facts available for analysis"],
            "dimensions": [],
            "recommendations": [
                {
                    "priority": 1,
                    "problem": "Resume facts are too sparse",
                    "why": "Quality scoring needs roles, skills, or experience text",
                    "action": "Upload a clearer resume or confirm extracted facts",
                }
            ],
            "limitations": [
                "Does not measure personal worth or hiring likelihood",
                "Does not use match-1.0 or intel-1.0 completeness as this score",
            ],
        }

    dims: list[dict[str, Any]] = []

    # 1. Content completeness (sections present — not preference completeness)
    needed = ["role", "skill", "experience", "summary", "degree"]
    present = sum(1 for k in ("role", "skills", "skill", "experience", "summary", "degree", "education", "project") if k in kinds)
    # map skill/skills
    section_score = 0
    checks = [
        ("role" in kinds or "experience" in kinds, 6, "roles/experience"),
        ("skill" in kinds or "skills" in kinds, 5, "skills"),
        ("summary" in kinds, 3, "summary"),
        ("degree" in kinds or "education" in kinds, 3, "education"),
        ("project" in kinds, 3, "projects"),
    ]
    detail = []
    for ok, pts, label in checks:
        if ok:
            section_score += pts
            detail.append(label)
    missing_recs = []
    if "role" not in kinds and "experience" not in kinds:
        missing_recs.append("Add at least one role with dates")
    if "skill" not in kinds and "skills" not in kinds:
        missing_recs.append("List skills you can evidence")
    dims.append(
        _dim(
            "content_completeness",
            section_score,
            f"Resume sections evidenced: {', '.join(detail) or 'none'}",
            recommendations=missing_recs,
            limitations=["Optional sections missing are not treated as candidate failure"],
        )
    )

    # 2. Achievement specificity
    bullets = [f for f in facts_n if str(f.get("kind")).lower() == "experience"]
    specific = 0
    for b in bullets:
        v = str(b.get("value") or "").lower()
        if any(w in v for w in ("built", "led", "designed", "shipped", "reduced", "increased", "launched", "owned", "implemented", "created", "improved")):
            specific += 1
        if any(ch.isdigit() for ch in v):
            specific += 0.5  # quantified — only if candidate wrote digits; we don't invent
    ach_score = 0 if not bullets else min(15, 4 + specific * 2.5)
    dims.append(
        _dim(
            "achievement_specificity",
            ach_score if bullets else 0,
            f"{len(bullets)} experience bullets; {specific:.0f} specificity signals",
            evidence_refs=[f"fact:{i}" for i, f in enumerate(facts_n) if str(f.get("kind")).lower() == "experience"][:5],
            recommendations=(
                []
                if specific >= 2
                else ["Rewrite weak bullets with action + context + outcome you can substantiate — do not invent metrics"]
            ),
            limitations=["No metrics are generated by OpenJobClaw"],
        )
    )

    # 3. Evidence strength
    skills = evidence_result.get("skills") or []
    demo = sum(1 for s in skills if s.get("bucket") == "demonstrated")
    claimed = sum(1 for s in skills if s.get("bucket") == "claimed")
    ev_score = min(20, demo * 4 + min(claimed, 3) * 1.5)
    dims.append(
        _dim(
            "evidence_strength",
            ev_score,
            f"{demo} demonstrated skills, {claimed} claimed-only skills",
            recommendations=(
                ["Add role/project bullets that show how you used claimed skills"]
                if claimed > demo
                else []
            ),
            limitations=["Certification/education support is not counted as full demonstration"],
        )
    )

    # 4. Role / project clarity
    roles = [f for f in facts_n if str(f.get("kind")).lower() == "role"]
    clarity = min(15, len(roles) * 4 + (3 if "project" in kinds else 0))
    vague = sum(1 for r in roles if len(str(r.get("value") or "")) < 12)
    clarity = max(0, clarity - vague * 2)
    dims.append(
        _dim(
            "role_project_clarity",
            clarity,
            f"{len(roles)} role facts; projects={'yes' if 'project' in kinds else 'no'}",
            recommendations=["Use Title — Company · dates for each role"] if vague else [],
        )
    )

    # 5. Skills evidence quality
    ratio = (demo / max(1, demo + claimed)) if (demo + claimed) else 0
    sk_score = min(15, 5 + ratio * 10 + min(demo, 4))
    dims.append(
        _dim(
            "skills_evidence_quality",
            sk_score if skills else 2,
            f"Demonstrated/claimed ratio={ratio:.2f}",
            recommendations=["Confirm skills and attach them to real work evidence"],
            limitations=["Unmapped skills remain valid; taxonomy gaps are not quality failures"],
        )
    )

    # 6. Readability / structure
    read = 6
    if text and len(text) > 200:
        read += 2
    if text and ("|" in text[:100] or "\t\t" in text):
        read -= 3
        lim = ["Complex layout markers — parser may miss sections"]
    else:
        lim = []
    if "summary" in kinds:
        read += 2
    dims.append(
        _dim(
            "readability_structure",
            max(0, min(10, read)),
            "Heuristic structure signals from facts/text",
            limitations=lim + ["Parser limits are not candidate quality failures"],
            recommendations=["Prefer simple section headings for ATS-friendly structure"] if lim else [],
        )
    )

    # 7. Date / chronology consistency — gaps NOT penalised
    unknown = sum(1 for iv in chronology.get("intervals") or [] if iv.get("ambiguity_state") in ("missing_dates", "missing_end"))
    overlaps = int(chronology.get("overlapping_employment_pairs") or 0)
    chrono_score = 5
    if unknown:
        chrono_score -= min(3, unknown)
    if overlaps:
        chrono_score -= 1  # overlap clarity issue, not gap
        # note: still not a gap penalty
    dims.append(
        _dim(
            "date_chronology_consistency",
            max(0, chrono_score),
            f"unknown_date_intervals={unknown}, overlapping_employment_pairs={overlaps}",
            recommendations=["Add month/year ranges where you know them"] if unknown else [],
            limitations=["Employment gaps never reduce this score"],
        )
    )

    # Aggregate: unavailable dims excluded from average renormalisation — all dims scored here
    usable = [d for d in dims if not d.get("unavailable") and d.get("score") is not None]
    total = sum(float(d["score"]) for d in usable)
    max_total = sum(int(d["max"]) for d in usable)
    overall = round(total) if max_total >= 50 else None
    insufficient = overall is None

    recs: list[dict[str, Any]] = []
    prio = 1
    for d in dims:
        for r in d.get("recommendations") or []:
            recs.append(
                {
                    "priority": prio,
                    "dimension": d["key"],
                    "problem": d["key"].replace("_", " "),
                    "why": d["explanation"],
                    "action": r,
                    "requires_confirmation": True,
                }
            )
            prio += 1

    return {
        "ruleset_version": RULESET_VERSION,
        "score": overall,
        "insufficient_evidence": insufficient,
        "insufficient_reasons": [] if not insufficient else ["Weighted dimensions below evidence floor"],
        "dimensions": dims,
        "recommendations": recs[:12],
        "weights": WEIGHTS,
        "limitations": [
            "Resume Quality measures document evidence quality, not candidate worth",
            "Does not use match-1.0",
            "Does not equal intel-1.0 completeness",
            "No prestige bonuses; no gap penalties; no protected attributes",
        ],
    }
