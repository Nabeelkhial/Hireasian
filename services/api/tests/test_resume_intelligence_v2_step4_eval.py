"""Step 4 gold-labelled evaluation harness — labels never come from extractors."""

from __future__ import annotations

import json
import time
from collections import defaultdict
from pathlib import Path

from app.modules.resume_intelligence_v2.analyze import analyze_resume_intelligence
from app.modules.resume_intelligence_v2.chronology import analyze_chronology, extract_range
from app.modules.resume_intelligence_v2.versions import EVIDENCE_VERSION, ENGINE_VERSION, RULESET_VERSION

GOLD = Path(__file__).parent / "fixtures" / "resume_intelligence_v2" / "gold" / "gold_cases_v4.json"


def _load():
    data = json.loads(GOLD.read_text(encoding="utf-8"))
    assert data.get("version")
    return data


def test_gold_dataset_size_and_independence_marker():
    data = _load()
    assert len(data["cases"]) >= 100
    assert "never" in (data.get("label_independence") or "").lower() or "literals" in (
        data.get("label_independence") or ""
    ).lower()
    # Runtime modules must not import gold path
    from pathlib import Path as P

    root = P(__file__).resolve().parents[1] / "app"
    leaks = []
    for p in root.rglob("*.py"):
        txt = p.read_text(encoding="utf-8", errors="ignore")
        if "gold_cases_v4" in txt or "ri-eval-2026.12.step4-gold" in txt:
            leaks.append(str(p))
    assert not leaks


def test_gold_eval_metrics_report(capsys):
    """Compute component metrics; assert floors without claiming world-class accuracy."""
    data = _load()
    cases = data["cases"]

    tp = fp = fn = 0
    must_not_violations = 0
    must_not_total = 0
    class_ok = class_n = 0
    chrono_overlap_ok = chrono_overlap_n = 0
    chrono_present_ok = chrono_present_n = 0
    chrono_missing_ok = chrono_missing_n = 0
    repro_fail = 0
    by_family = defaultdict(lambda: {"tp": 0, "fp": 0, "fn": 0})
    rq_pairs: dict[str, dict[str, int | None]] = {}
    t0 = time.perf_counter()

    for case in cases:
        gold = case["gold"]
        out = analyze_resume_intelligence(candidate_id=case["id"], facts=case["facts"])
        out2 = analyze_resume_intelligence(candidate_id=case["id"], facts=case["facts"])
        if out["resume_quality"]["score"] != out2["resume_quality"]["score"]:
            repro_fail += 1

        skills = (out.get("skills") or {}).get("skills") or []
        pred_ids = {s["skill_id"] for s in skills}
        pred_by = {s["skill_id"]: s for s in skills}

        positive = set(gold.get("claimed_skill_ids") or []) | set(
            gold.get("demonstrated_employment_skill_ids") or []
        ) | set(gold.get("demonstrated_project_skill_ids") or []) | set(
            gold.get("education_supported_skill_ids") or []
        ) | set(gold.get("certification_supported_skill_ids") or [])

        # Precision/recall over taxonomy-mapped positives only (exclude unmapped-only cases)
        if positive:
            hit = pred_ids & positive
            miss = positive - pred_ids
            # Extra mapped predictions that are not in gold positives and not must_not
            extras = {
                p
                for p in pred_ids
                if p in positive or p.startswith("ha_skill_unmapped_")
            }
            # False positives: predicted mapped skills outside gold positives
            false_pos = {
                p
                for p in pred_ids
                if not p.startswith("ha_skill_unmapped_") and p not in positive
            }
            # Soft: transferable inferred are separate list — ignore for strict FP if only there
            inferred = {
                i["skill_id"] for i in ((out.get("skills") or {}).get("inferred_transferable") or [])
            }
            false_pos -= inferred

            tp += len(hit)
            fn += len(miss)
            fp += len(false_pos)
            fam = case.get("family") or "unknown"
            by_family[fam]["tp"] += len(hit)
            by_family[fam]["fn"] += len(miss)
            by_family[fam]["fp"] += len(false_pos)

        for ban in gold.get("must_not_extract_skill_ids") or []:
            must_not_total += 1
            if ban in pred_ids:
                must_not_violations += 1

        # Classification: demonstrated employment gold should be demonstrated bucket if present
        for sid in gold.get("demonstrated_employment_skill_ids") or []:
            if sid in pred_by:
                class_n += 1
                if pred_by[sid].get("bucket") == "demonstrated":
                    class_ok += 1
        for sid in gold.get("certification_supported_skill_ids") or []:
            if sid in pred_by:
                class_n += 1
                if pred_by[sid].get("bucket") != "demonstrated" or "supported_certification" in (
                    pred_by[sid].get("classifications") or []
                ):
                    # Pass if not pure demonstrated-from-cert-only
                    if pred_by[sid].get("bucket") == "demonstrated" and pred_by[sid].get(
                        "classifications"
                    ) == ["supported_certification"]:
                        pass
                    else:
                        class_ok += 1

        chrono_g = gold.get("chronology") or {}
        chrono = analyze_chronology(case["facts"])
        if "expect_overlap" in chrono_g:
            chrono_overlap_n += 1
            ov = int(chrono.get("overlapping_employment_pairs") or 0) > 0
            if ov == bool(chrono_g["expect_overlap"]):
                chrono_overlap_ok += 1
        if chrono_g.get("expect_present"):
            chrono_present_n += 1
            roles = [f for f in case["facts"] if f.get("kind") == "role"]
            if roles:
                _, end, _ = extract_range(roles[0]["value"])
                if end and getattr(end, "is_present", False):
                    chrono_present_ok += 1
        if chrono_g.get("expect_missing_dates"):
            chrono_missing_n += 1
            amb = [iv for iv in chrono.get("intervals") or [] if iv.get("ambiguity_state") == "missing_dates"]
            if amb:
                chrono_missing_ok += 1

        rq_meta = gold.get("rq") or {}
        if rq_meta.get("pair_group"):
            rq_pairs.setdefault(rq_meta["pair_group"], {})[rq_meta["pair_role"]] = out["resume_quality"][
                "score"
            ]

        if gold.get("expect_unmapped_contains"):
            assert any(
                any(tok in s["skill_id"] for tok in gold["expect_unmapped_contains"])
                for s in skills
                if s.get("unmapped")
            )

    elapsed = time.perf_counter() - t0
    precision = tp / (tp + fp) if (tp + fp) else 0.0
    recall = tp / (tp + fn) if (tp + fn) else 0.0
    neg_acc = 1.0 - (must_not_violations / must_not_total if must_not_total else 0.0)
    class_acc = class_ok / class_n if class_n else 0.0
    overlap_acc = chrono_overlap_ok / chrono_overlap_n if chrono_overlap_n else None
    present_acc = chrono_present_ok / chrono_present_n if chrono_present_n else None
    missing_acc = chrono_missing_ok / chrono_missing_n if chrono_missing_n else None

    # RQ pairs
    prestige_ok = stuffing_ok = improve_ok = True
    if "prestige" in rq_pairs:
        prestige_ok = rq_pairs["prestige"].get("baseline") == rq_pairs["prestige"].get("variant")
    if "stuffing" in rq_pairs:
        stuffing_ok = (rq_pairs["stuffing"].get("variant") or 0) <= (
            rq_pairs["stuffing"].get("baseline") or 0
        ) + 3
    if "improve" in rq_pairs:
        improve_ok = (rq_pairs["improve"].get("variant") or 0) > (
            rq_pairs["improve"].get("baseline") or 0
        )

    report = {
        "n_cases": len(cases),
        "engine_version": ENGINE_VERSION,
        "evidence_version": EVIDENCE_VERSION,
        "ruleset_version": RULESET_VERSION,
        "skill_precision": round(precision, 3),
        "skill_recall": round(recall, 3),
        "tp": tp,
        "fp": fp,
        "fn": fn,
        "negation_non_hands_on_accuracy": round(neg_acc, 3),
        "must_not_violations": must_not_violations,
        "must_not_total": must_not_total,
        "evidence_classification_accuracy": round(class_acc, 3),
        "chronology_overlap_accuracy": None if overlap_acc is None else round(overlap_acc, 3),
        "chronology_present_accuracy": None if present_acc is None else round(present_acc, 3),
        "chronology_missing_dates_accuracy": None if missing_acc is None else round(missing_acc, 3),
        "repro_failures": repro_fail,
        "rq_prestige_invariant": prestige_ok,
        "rq_stuffing_resistant": stuffing_ok,
        "rq_improves_with_evidence": improve_ok,
        "latency_total_s": round(elapsed, 3),
        "latency_per_case_ms": round(1000 * elapsed / max(1, len(cases)), 2),
        "by_family": {
            k: {
                "precision": round(v["tp"] / (v["tp"] + v["fp"]), 3) if (v["tp"] + v["fp"]) else None,
                "recall": round(v["tp"] / (v["tp"] + v["fn"]), 3) if (v["tp"] + v["fn"]) else None,
                **v,
            }
            for k, v in sorted(by_family.items())
        },
    }
    out_path = Path(__file__).resolve().parents[2] / "docs" / "operations" / "_step4_metrics_cache.json"
    # Prefer writing beside fixtures if docs path missing during test cwd
    cache = Path("tests/fixtures/resume_intelligence_v2/gold/last_metrics.json")
    cache.write_text(json.dumps(report, indent=2), encoding="utf-8")
    print(json.dumps(report, indent=2))

    assert len(cases) >= 100
    assert repro_fail == 0
    assert precision >= 0.55
    assert recall >= 0.55
    assert neg_acc >= 0.95
    assert prestige_ok and stuffing_ok and improve_ok
    if overlap_acc is not None:
        assert overlap_acc >= 0.8
