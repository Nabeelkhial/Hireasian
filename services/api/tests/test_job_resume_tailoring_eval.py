"""Labelled factual-integrity evaluation for tailor-1.0.0."""

from __future__ import annotations

from app.modules.job_resume_tailoring.eval.cases import EVAL_CASES, run_integrity_case


def test_all_labelled_integrity_cases():
    failures: list[str] = []
    for case in EVAL_CASES:
        ok, reason = run_integrity_case(case)
        if not ok:
            failures.append(f"{case['id']} ({case['label']}): {reason}")
    assert not failures, "Integrity eval failures:\n" + "\n".join(failures)


def test_eval_case_count():
    assert len(EVAL_CASES) >= 10
