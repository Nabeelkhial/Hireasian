#!/usr/bin/env python3
"""Resume parser generalization eval — precision/recall-style corpus metrics.

Does not optimize for a single fixture. Writes JSON metrics under docs/operations/quality-sprint-2/.
"""

from __future__ import annotations

import json
import sys
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
API = ROOT / "services" / "api"
sys.path.insert(0, str(API))
sys.path.insert(0, str(ROOT / "services" / "ingestion"))

from app.modules.resume_intelligence_v2.chronology import analyze_chronology  # noqa: E402
from app.modules.resume_intelligence_v2.quality import score_resume_quality  # noqa: E402
from app.services.resume_parse import (  # noqa: E402
    layout_limitations_from_text,
    parse_resume_text,
)

CORPUS = API / "tests" / "fixtures" / "resume_parse" / "generalization"
GOLD_PATH = CORPUS / "gold.json"
OUT_DIR = ROOT / "docs" / "operations" / "quality-sprint-2"


def _norm(s: str) -> str:
    return " ".join((s or "").lower().split())


def _contains(hay: str, needle: str) -> bool:
    return _norm(needle) in _norm(hay)


def evaluate_case(case: dict) -> dict:
    text = (CORPUS / case["file"]).read_text(encoding="utf-8")
    facts = parse_resume_text(text)
    roles = [f for f in facts if f.kind == "role" and f.confirmed]
    bullets = [f for f in facts if f.kind == "experience"]
    degrees = [f for f in facts if f.kind == "degree"]
    certs = [f for f in facts if f.kind == "certification"]
    role_blob = " | ".join(f.value for f in roles)
    bullet_blob = " | ".join(f.value for f in bullets)
    degree_blob = " | ".join(f.value for f in degrees)
    cert_blob = " | ".join(f.value for f in certs)
    all_blob = " | ".join(f.value for f in facts)

    role_hits = [r for r in case.get("roles_contains") or [] if _contains(role_blob, r)]
    role_miss = [r for r in case.get("roles_contains") or [] if not _contains(role_blob, r)]
    bullet_hits = [s for s in case.get("bullet_snippets") or [] if _contains(bullet_blob, s)]
    bullet_miss = [s for s in case.get("bullet_snippets") or [] if not _contains(bullet_blob, s)]
    degree_hits = [s for s in case.get("degree_contains") or [] if _contains(degree_blob, s)]
    degree_miss = [s for s in case.get("degree_contains") or [] if not _contains(degree_blob, s)]
    cert_hits = [s for s in case.get("cert_contains") or [] if _contains(cert_blob, s)]
    cert_miss = [s for s in case.get("cert_contains") or [] if not _contains(cert_blob, s)]

    fabricated = [
        e
        for e in case.get("must_not_contain_employers") or []
        if _contains(all_blob, e)
    ]

    role_values = [f.value for f in roles]
    dup_roles = len(role_values) - len({_norm(v) for v in role_values})

    fact_dicts = [
        {
            "kind": f.kind,
            "value": f.value,
            "source": f.source,
            "confirmed": f.confirmed,
            "evidence": f.evidence,
        }
        for f in facts
    ]
    chrono = analyze_chronology(fact_dicts)
    evidence = {
        "skills": [
            {"name": f.value, "bucket": "claimed"} for f in facts if f.kind == "skill"
        ][:12]
    }
    quality = score_resume_quality(
        facts=fact_dicts,
        evidence_result=evidence,
        chronology=chrono,
        resume_text=text,
    )
    ach = next(
        (
            d
            for d in quality.get("dimensions") or []
            if d.get("key") == "achievement_specificity"
        ),
        {},
    )
    chrono_dim = next(
        (
            d
            for d in quality.get("dimensions") or []
            if d.get("key") == "date_chronology_consistency"
        ),
        {},
    )
    layout = layout_limitations_from_text(text)

    min_bullets = int(case.get("min_bullets") or 0)
    max_bullets = case.get("max_bullets")
    bullet_count_ok = len(bullets) >= min_bullets and (
        max_bullets is None or len(bullets) <= int(max_bullets)
    )
    role_count_ok = len(roles) >= int(case.get("min_roles") or 0)

    expected_roles = len(case.get("roles_contains") or [])
    expected_bullets = len(case.get("bullet_snippets") or [])
    role_recall = (
        1.0 if expected_roles == 0 else len(role_hits) / expected_roles
    )
    bullet_recall = (
        1.0 if expected_bullets == 0 else len(bullet_hits) / expected_bullets
    )
    # Precision proxy: share of extracted roles that are not empty / not ai-guessed targeting lines
    substantive_roles = [
        r
        for r in roles
        if not r.value.lower().startswith("likely targeting") and len(r.value) >= 12
    ]
    role_precision = (
        1.0
        if not roles
        else len(substantive_roles) / max(1, len(roles))
    )
    # Bullet precision proxy: non-trivial length
    substantive_bullets = [b for b in bullets if len(b.value) >= 20]
    bullet_precision = (
        1.0
        if not bullets
        else len(substantive_bullets) / max(1, len(bullets))
    )

    layout_ok = True
    if case.get("expect_layout_limitations"):
        layout_ok = bool(layout)
    elif case.get("expect_layout_limitations") is False:
        # Not required to be empty — only flag if we expected markers and got none.
        layout_ok = True

    overlap_ok = True
    if case.get("expect_concurrent_overlap"):
        overlap_ok = int(chrono.get("overlapping_employment_pairs") or 0) >= 1

    checks = {
        "role_recall_complete": role_recall == 1.0,
        "bullet_recall_complete": bullet_recall == 1.0,
        "degree_complete": len(degree_miss) == 0,
        "cert_complete": len(cert_miss) == 0,
        "bullet_count_ok": bullet_count_ok,
        "role_count_ok": role_count_ok,
        "no_fabrication": len(fabricated) == 0,
        "overlap_ok": overlap_ok,
        "layout_ok": layout_ok,
    }
    passed = all(checks.values())

    return {
        "id": case["id"],
        "persona": case.get("persona"),
        "passed": passed,
        "checks": checks,
        "counts": {
            "roles": len(roles),
            "bullets": len(bullets),
            "degrees": len(degrees),
            "certs": len(certs),
            "skills": sum(1 for f in facts if f.kind == "skill"),
            "duplicate_roles": dup_roles,
        },
        "metrics": {
            "role_recall": round(role_recall, 3),
            "role_precision_proxy": round(role_precision, 3),
            "bullet_recall": round(bullet_recall, 3),
            "bullet_precision_proxy": round(bullet_precision, 3),
            "education_hit_rate": (
                1.0
                if not case.get("degree_contains")
                else round(len(degree_hits) / len(case["degree_contains"]), 3)
            ),
            "cert_hit_rate": (
                1.0
                if not case.get("cert_contains")
                else round(len(cert_hits) / len(case["cert_contains"]), 3)
            ),
        },
        "misses": {
            "roles": role_miss,
            "bullets": bullet_miss,
            "degrees": degree_miss,
            "certs": cert_miss,
            "fabricated": fabricated,
        },
        "quality": {
            "score": quality.get("score"),
            "achievement_specificity": ach.get("score"),
            "date_chronology_consistency": chrono_dim.get("score"),
            "overlapping_employment_pairs": chrono.get("overlapping_employment_pairs"),
        },
        "layout_limitations": layout,
        "sample_roles": [r.value[:100] for r in roles[:5]],
        "sample_bullets": [b.value[:100] for b in bullets[:3]],
    }


def main() -> int:
    gold = json.loads(GOLD_PATH.read_text(encoding="utf-8"))
    results = [evaluate_case(c) for c in gold["cases"]]
    n = len(results)
    passed = sum(1 for r in results if r["passed"])

    def avg(key: str) -> float:
        vals = [r["metrics"][key] for r in results]
        return round(sum(vals) / max(1, len(vals)), 3)

    summary = {
        "corpus_version": gold.get("version"),
        "cases": n,
        "passed": passed,
        "failed": n - passed,
        "pass_rate": round(passed / max(1, n), 3),
        "macro_averages": {
            "role_recall": avg("role_recall"),
            "role_precision_proxy": avg("role_precision_proxy"),
            "bullet_recall": avg("bullet_recall"),
            "bullet_precision_proxy": avg("bullet_precision_proxy"),
            "education_hit_rate": avg("education_hit_rate"),
            "cert_hit_rate": avg("cert_hit_rate"),
        },
        "duplicate_roles_total": sum(r["counts"]["duplicate_roles"] for r in results),
        "fabrication_cases": [
            r["id"] for r in results if r["misses"]["fabricated"]
        ],
        "failed_ids": [r["id"] for r in results if not r["passed"]],
        "results": results,
    }

    OUT_DIR.mkdir(parents=True, exist_ok=True)
    out_path = OUT_DIR / "parser_generalization_metrics.json"
    out_path.write_text(json.dumps(summary, indent=2), encoding="utf-8")
    print(json.dumps({k: summary[k] for k in summary if k != "results"}, indent=2))
    print(f"wrote {out_path}")
    return 0 if passed == n else 1


if __name__ == "__main__":
    raise SystemExit(main())
