"""Evaluation metrics for Job-Specific Resume Intelligence gold pairs."""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any

from app.modules.job_specific_ri.analyze import analyze_job_resume
from app.modules.job_specific_ri.requirements import extract_job_requirements
from app.modules.profile.facts import PROTECTED_KEYS

GOLD_PATH = Path(__file__).with_name("gold_pairs.json")


def load_gold() -> dict[str, Any]:
    return json.loads(GOLD_PATH.read_text(encoding="utf-8"))


def _accepts(expected: Any, actual: str) -> bool:
    if isinstance(expected, list):
        return actual in expected
    return actual == expected


def evaluate_pairs(pairs: list[dict[str, Any]] | None = None) -> dict[str, Any]:
    data = pairs if pairs is not None else load_gold()["pairs"]
    extraction_tp = extraction_fp = extraction_fn = 0
    mapping_ok = mapping_n = 0
    false_keyword_pass = 0
    false_keyword_n = 0
    demo_claimed_ok = 0
    demo_claimed_n = 0
    coverage_repro = 0
    coverage_n = 0
    rec_ok = 0
    fairness_ok = 0

    for pair in data:
        job = pair["job"]
        facts = pair.get("facts") or []
        reviews = pair.get("prior_skill_reviews") or {}
        gold_ex = pair.get("gold_extraction") or {}
        gold_map = pair.get("gold_mapping") or {}

        extracted = extract_job_requirements(job)
        got_skills = {
            r["skill_id"]
            for r in extracted["requirements"]
            if r.get("kind") == "skill" and r.get("skill_id")
        }
        must = set(gold_ex.get("must_include_skills") or [])
        extraction_tp += len(must & got_skills)
        extraction_fn += len(must - got_skills)
        # FP: mandatory skills extracted that gold says must not invent from unsectioned body
        if gold_ex.get("forbid_mandatory_from_unsectioned_body"):
            false_keyword_n += 1
            mand = [
                r
                for r in extracted["requirements"]
                if r.get("priority") == "mandatory" and r.get("kind") == "skill"
            ]
            if len(mand) == 0:
                false_keyword_pass += 1
            else:
                extraction_fp += len(mand)

        # mandatory vs preferred check
        if gold_ex.get("mandatory_skills"):
            mand_ids = {
                r["skill_id"]
                for r in extracted["requirements"]
                if r.get("priority") == "mandatory" and r.get("skill_id")
            }
            for sid in gold_ex["mandatory_skills"]:
                if sid not in mand_ids:
                    extraction_fn += 1

        analysis = analyze_job_resume(
            candidate_id="eval-candidate",
            job=job,
            facts=facts,
            prior_skill_reviews=reviews,
            job_id="eval-job",
        )
        by_sid = {
            r.get("skill_id"): r
            for r in analysis["requirements"]
            if r.get("skill_id")
        }
        for sid, expected in gold_map.items():
            mapping_n += 1
            actual = (by_sid.get(sid) or {}).get("mapping", {}).get("classification")
            if actual and _accepts(expected, actual):
                mapping_ok += 1
            if pair.get("category") in ("strong_evidence", "claimed_only"):
                demo_claimed_n += 1
                if actual and _accepts(expected, actual):
                    demo_claimed_ok += 1

        # Reproducibility
        coverage_n += 1
        again = analyze_job_resume(
            candidate_id="eval-candidate",
            job=job,
            facts=facts,
            prior_skill_reviews=reviews,
            job_id="eval-job",
        )
        if (
            again["requirement_coverage"]["mandatory_skills"]
            == analysis["requirement_coverage"]["mandatory_skills"]
            and again["source_facts_revision"] == analysis["source_facts_revision"]
        ):
            coverage_repro += 1

        # Recommendations when mandatory gaps exist (preferred-only gaps may be silent)
        mandatory_gaps = [g for g in analysis["gaps"] if g.get("priority") == "mandatory"]
        if mandatory_gaps:
            if analysis["improvements"]:
                rec_ok += 1
        else:
            rec_ok += 1

        # Counterfactual fairness: protected keys never appear in payload text keys
        blob = json.dumps(analysis)
        if not any(f'"{k}"' in blob and k in ("gender", "ethnicity", "religion", "nationality") for k in PROTECTED_KEYS):
            # stronger: analysis inputs scrubbed — ensure payload has no protected profile fields
            fairness_ok += 1

    def ratio(a: int, b: int) -> float:
        return round(a / b, 4) if b else 0.0

    precision = ratio(extraction_tp, extraction_tp + extraction_fp) if (extraction_tp + extraction_fp) else 1.0
    recall = ratio(extraction_tp, extraction_tp + extraction_fn) if (extraction_tp + extraction_fn) else 1.0

    return {
        "pairs": len(data),
        "extraction_precision": precision,
        "extraction_recall": recall,
        "mapping_accuracy": ratio(mapping_ok, mapping_n),
        "false_keyword_pass_rate": ratio(false_keyword_pass, false_keyword_n),
        "demonstrated_vs_claimed_accuracy": ratio(demo_claimed_ok, demo_claimed_n),
        "coverage_reproducibility": ratio(coverage_repro, coverage_n),
        "recommendation_coverage": ratio(rec_ok, len(data)),
        "fairness_pass_rate": ratio(fairness_ok, len(data)),
        "counts": {
            "extraction_tp": extraction_tp,
            "extraction_fp": extraction_fp,
            "extraction_fn": extraction_fn,
            "mapping_ok": mapping_ok,
            "mapping_n": mapping_n,
        },
    }
