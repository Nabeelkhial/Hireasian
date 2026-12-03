"""Labelled CPI evaluation suite (≥120 cases)."""

from __future__ import annotations

from app.modules.career_potential.eval.cases import EVAL_CASES, evaluate_all


def test_eval_case_count():
    assert len(EVAL_CASES) >= 120


def test_labelled_evaluation_suite():
    summary = evaluate_all()
    assert summary["fail_count"] == 0, summary["failures"][:20]
    assert summary["pass_count"] == summary["total"]
