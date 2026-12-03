"""Match eval pack scale — lab target 300 synthetic pairs; match-1.0 frozen."""

from __future__ import annotations

from app.modules.matching.engine import MATCH_ALGORITHM_VERSION
from app.modules.matching.eval_dataset.generate import build_eval_dataset
from app.modules.matching.eval_dataset.metrics import run_evaluation


def test_match_algorithm_still_frozen():
    assert MATCH_ALGORITHM_VERSION == "match-1.0"


def test_eval_dataset_builds_to_300():
    cases = build_eval_dataset(target=300)
    assert len(cases) == 300
    ids = [c["id"] for c in cases]
    assert len(ids) == len(set(ids))


def test_evaluation_300_returns_metrics():
    result = run_evaluation(target=300, k=10)
    assert result["dataset_size"] == 300
    assert result["k"] == 10
    assert result["precision_at_k"] is not None
    assert result["by_label"]
    assert result.get("next_milestone") == 300
