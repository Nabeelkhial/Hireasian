"""Phase 7 matching engine + evaluation dataset."""

from __future__ import annotations

import uuid
from datetime import datetime, timezone

from app.models.job import Job
from app.modules.matching.engine import MATCH_ALGORITHM_VERSION, match_job_to_candidate
from app.modules.matching.eval_cases import EVAL_CASES
from app.modules.matching.score import score_for_candidate
from app.modules.profile.facts import PROTECTED_KEYS


def _job_from_case(spec: dict) -> Job:
    return Job(
        id=uuid.uuid4(),
        source="greenhouse",
        external_id=str(uuid.uuid4())[:8],
        title=spec["title"],
        company_name=spec.get("company_name", "Co"),
        location=spec.get("location"),
        apply_url="https://example.com/apply",
        description_text=spec.get("description_text", ""),
        is_active=True,
        content_hash=uuid.uuid4().hex,
        raw={},
        country_code=spec.get("country_code"),
        workplace_type=spec.get("workplace_type"),
        remote_scope=spec.get("remote_scope"),
        eligible_countries=spec.get("eligible_countries"),
        seniority=spec.get("seniority"),
        skills=spec.get("skills"),
        salary_min=spec.get("salary_min"),
        salary_max=spec.get("salary_max"),
        salary_currency=spec.get("salary_currency"),
        fetched_at=datetime.now(timezone.utc),
    )


def test_algorithm_versioned():
    job = _job_from_case(
        {"title": "Engineer", "skills": ["Python"], "location": "SG", "country_code": "SG"}
    )
    expl = match_job_to_candidate(job, profile={"skills": ["Python"], "careerStage": "Mid"})
    assert expl.algorithm_version == MATCH_ALGORITHM_VERSION


def test_no_protected_attrs_in_ranking():
    job = _job_from_case({"title": "Engineer", "skills": ["Python"]})
    expl = match_job_to_candidate(
        job,
        profile={
            "skills": ["Python"],
            "gender": "F",
            "nationality": "PK",
            "first": "Aisha",
        },
    )
    assert expl.overall_score is not None or expl.data_limitations
    # Engine builds intel from scrubbed view internally via scrubbed_profile_view
    assert "gender" not in (expl.ranking_signals or {})


def test_incomplete_not_hard_unqualified():
    job = _job_from_case({"title": "Engineer", "skills": ["Python"]})
    expl = match_job_to_candidate(job, profile={}, facts=[])
    assert expl.hard_requirements_met is True or not any(d.hard_fail for d in expl.dimensions)
    assert any("Insufficient" in x or "incomplete" in x.lower() for x in expl.data_limitations)
    # Score may be None — never treat blank profile as a firm rejection flag alone
    assert expl.overall_score is None or expl.overall_score <= 50


def test_incomplete_profile_not_inflated_by_job_seniority():
    """Eval-style empty profile must not score via job title seniority + freshness alone."""
    job = _job_from_case(
        {
            "title": "Senior Product Manager",
            "skills": ["Python", "SQL"],
            "seniority": "senior",
            "country_code": "SG",
        }
    )
    expl = match_job_to_candidate(
        job,
        profile={"skills": [], "roles": [], "locations": []},
        facts=[],
    )
    assert expl.overall_score is None
    sen_dims = [d for d in expl.dimensions if d.key in ("seniority", "experience")]
    assert sen_dims and all(not d.available for d in sen_dims)
    assert any(
        "skill" in x.lower() or "insufficient" in x.lower() or "sparse" in x.lower()
        for x in expl.data_limitations
    )


def test_score_reproducible():
    job = _job_from_case(
        {
            "title": "Senior Product Manager Payments",
            "location": "Singapore",
            "country_code": "SG",
            "skills": ["Python", "SQL", "Payments"],
            "seniority": "senior",
            "description_text": "fintech payments",
        }
    )
    profile = {
        "skills": ["Python", "SQL", "Payments"],
        "roles": ["Product Manager"],
        "locations": ["Singapore"],
        "careerStage": "Senior (7+ years)",
        "industries": ["Fintech"],
    }
    a = match_job_to_candidate(job, profile=profile)
    b = match_job_to_candidate(job, profile=profile)
    assert a.overall_score == b.overall_score
    assert a.algorithm_version == b.algorithm_version


def test_eval_dataset_cases():
    results = []
    for case in EVAL_CASES:
        job = _job_from_case(case["job"])
        expl = match_job_to_candidate(
            job, profile=case.get("profile"), facts=case.get("facts") or []
        )
        if "expect_score_min" in case:
            assert expl.overall_score is not None
            assert expl.overall_score >= case["expect_score_min"], case["id"]
        if "expect_score_max" in case:
            assert (expl.overall_score or 0) <= case["expect_score_max"], case["id"]
        if case.get("expect_hard_fail"):
            assert expl.hard_requirements_met is False or any(
                d.hard_fail for d in expl.dimensions
            ), case["id"]
        if "expect_concern_substr" in case:
            blob = " ".join(expl.potential_concerns + [expl.experience_assessment]).lower()
            assert case["expect_concern_substr"].lower() in blob, case["id"]
        if case.get("expect_location_partial"):
            assert expl.location_assessment
            assert (expl.overall_score or 100) < 90 or "Partial" in expl.location_assessment
        if case.get("expect_score_none_or_low"):
            assert expl.overall_score is None or expl.overall_score <= 50, case["id"]
        if case.get("expect_limitation_substr"):
            blob = " ".join(expl.data_limitations).lower()
            assert case["expect_limitation_substr"].lower() in blob, case["id"]
        results.append(
            {
                "id": case["id"],
                "label": case["label"],
                "score": expl.overall_score,
                "hard_ok": expl.hard_requirements_met,
            }
        )
    # Precision@K proxy: strong case ranks above weak when compared
    by_id = {r["id"]: r for r in results}
    assert (by_id["strong_sg_pm"]["score"] or 0) > (by_id["weak_keyword_only"]["score"] or 0)


def test_legacy_fit_wrapper_still_works():
    job = _job_from_case(
        {
            "title": "Senior Product Manager Payments",
            "location": "Singapore",
            "skills": ["Python", "SQL", "Payments"],
            "description_text": "Python SQL roadmaps fintech payments",
            "seniority": "senior",
        }
    )
    result = score_for_candidate(
        job,
        profile={
            "skills": ["Python", "SQL", "Payments"],
            "roles": ["Product Manager"],
            "locations": ["Singapore"],
            "workModes": ["Hybrid"],
            "careerStage": "Senior (7+ years)",
            "industries": ["Fintech"],
        },
        facts=[],
    )
    assert result.fit_score > 40
    assert len(result.factors) == 5
    assert not (PROTECTED_KEYS & {"skills", "roles"})


def test_skill_evidence_from_titles_and_listed_skills():
    from app.modules.matching.engine import _has_evidence

    skills = "Model refinement with ML teams\nJira"
    resume = "Senior Product Manager | Vaultrix\nShipped a go-to-market plan."
    assert _has_evidence("product management", skills, resume)  # stem: manager ~ management
    assert _has_evidence("ML", skills, resume)  # short token, from listed skills
    assert not _has_evidence("go", skills, resume)  # prose "go-to-market" is not Go
    assert not _has_evidence("rust", skills, resume)
