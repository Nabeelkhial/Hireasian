"""Offline match evaluation metrics — precision@K style over labeled pairs."""

from __future__ import annotations

from typing import Any

from app.models.job import Job
from app.modules.matching.engine import match_job_to_candidate
from app.modules.matching.eval_dataset.generate import build_eval_dataset


def _job_obj(spec: dict[str, Any]) -> Job:
    import uuid
    from datetime import datetime, timezone

    return Job(
        id=uuid.uuid4(),
        source="eval",
        external_id=str(uuid.uuid4())[:8],
        title=spec.get("title") or "Role",
        company_name=spec.get("company_name") or "Co",
        location=spec.get("location"),
        apply_url="https://example.com/apply",
        description_text=spec.get("description_text") or "",
        is_active=True,
        content_hash=uuid.uuid4().hex,
        raw={},
        country_code=spec.get("country_code"),
        workplace_type=spec.get("workplace_type"),
        seniority=spec.get("seniority"),
        skills=spec.get("skills") or [],
        salary_min=spec.get("salary_min"),
        salary_max=spec.get("salary_max"),
        salary_currency=spec.get("salary_currency"),
        remote_scope=spec.get("remote_scope"),
        eligible_countries=spec.get("eligible_countries"),
        ownership="sourced",
        fetched_at=datetime.now(timezone.utc),
    )


POSITIVE_LABELS = frozenset({"strong"})
NEGATIVE_LABELS = frozenset(
    {
        "weak",
        "mismatch_skills",
        "mismatch_seniority",
        "mismatch_location",
        "mismatch_remote",
        "incomplete_profile",
    }
)


def run_evaluation(target: int = 100, k: int = 10) -> dict[str, Any]:
    cases = build_eval_dataset(target=target)
    scored: list[tuple[float | None, str, str]] = []
    constraint_ok = 0
    constraint_n = 0

    for case in cases:
        job = _job_obj(case["job"])
        expl = match_job_to_candidate(
            job,
            profile=case.get("profile") or {},
            facts=case.get("facts") or [],
            resume_document=None,
        )
        score = expl.overall_score
        scored.append((score if score is not None else -1.0, case["label"], case["id"]))

        if "expect_score_min" in case and score is not None:
            constraint_n += 1
            if score >= case["expect_score_min"]:
                constraint_ok += 1
        if "expect_score_max" in case and score is not None:
            constraint_n += 1
            if score <= case["expect_score_max"]:
                constraint_ok += 1

    ranked = sorted(scored, key=lambda x: x[0], reverse=True)
    topk = ranked[:k]
    pos_in_topk = sum(1 for _, label, _ in topk if label in POSITIVE_LABELS)
    neg_in_topk = sum(1 for _, label, _ in topk if label in NEGATIVE_LABELS)
    total_pos = sum(1 for _, label, _ in scored if label in POSITIVE_LABELS)

    precision_at_k = round(pos_in_topk / k, 4) if k else None
    recall_at_k = round(pos_in_topk / total_pos, 4) if total_pos else None

    by_label: dict[str, dict[str, Any]] = {}
    for score, label, _ in scored:
        bucket = by_label.setdefault(label, {"n": 0, "scores": []})
        bucket["n"] += 1
        if score is not None and score >= 0:
            bucket["scores"].append(score)
    label_summary = {
        label: {
            "n": v["n"],
            "mean_score": round(sum(v["scores"]) / len(v["scores"]), 2) if v["scores"] else None,
        }
        for label, v in sorted(by_label.items())
    }

    return {
        "dataset_size": len(cases),
        "k": k,
        "precision_at_k": precision_at_k,
        "recall_at_k": recall_at_k,
        "positives_in_topk": pos_in_topk,
        "negatives_in_topk": neg_in_topk,
        "total_positives": total_pos,
        "constraint_pass_rate": round(constraint_ok / constraint_n, 4) if constraint_n else None,
        "constraint_n": constraint_n,
        "by_label": label_summary,
        "note": (
            "Offline synthetic labels only — not production precision. "
            "Do not optimize solely for higher mean scores."
        ),
        "next_milestone": 300,
    }
