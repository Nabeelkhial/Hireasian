"""JSRI gold-pair evaluation (≥100 pairs). Synthetic only — not production data."""

from __future__ import annotations

from app.modules.job_specific_ri.eval.metrics import evaluate_pairs, load_gold


def test_gold_pair_count():
    gold = load_gold()
    assert gold["pair_count"] >= 100
    assert len(gold["pairs"]) >= 100


def test_jsri_eval_metrics_thresholds():
    metrics = evaluate_pairs()
    assert metrics["pairs"] >= 100
    # Extraction should recover structured/section skills with high recall
    assert metrics["extraction_recall"] >= 0.85
    assert metrics["extraction_precision"] >= 0.80
    # Mapping accuracy across labelled skill ids
    assert metrics["mapping_accuracy"] >= 0.70
    # Unsectioned body must not invent mandatory skills
    assert metrics["false_keyword_pass_rate"] >= 0.90
    assert metrics["coverage_reproducibility"] >= 0.99
    assert metrics["fairness_pass_rate"] >= 0.99
    assert metrics["recommendation_coverage"] >= 0.90
