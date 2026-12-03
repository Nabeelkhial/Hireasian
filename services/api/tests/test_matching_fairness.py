"""Match-1.0 fairness — protected attributes must not change scores."""

from __future__ import annotations

import uuid
from datetime import datetime, timezone

from app.models.job import Job
from app.modules.matching.engine import MATCH_ALGORITHM_VERSION, match_job_to_candidate
from app.modules.profile.facts import PROTECTED_KEYS


def _job() -> Job:
    return Job(
        id=uuid.uuid4(),
        source="test",
        external_id=uuid.uuid4().hex[:12],
        title="Backend Engineer",
        company_name="Fair Co",
        location="Singapore",
        country_code="SG",
        workplace_type="remote",
        apply_url="https://example.com/apply",
        description_text="Python FastAPI SQL",
        skills=["Python", "FastAPI", "SQL"],
        seniority="mid",
        is_active=True,
        content_hash=uuid.uuid4().hex,
        fetched_at=datetime.now(timezone.utc),
        raw={},
    )


def test_protected_keys_documented():
    for key in ("gender", "nationality", "ethnicity", "religion", "age"):
        assert key in PROTECTED_KEYS


def test_protected_profile_fields_do_not_change_score():
    job = _job()
    base_profile = {
        "skills": ["Python", "FastAPI", "SQL"],
        "roles": ["Backend Engineer"],
        "locations": ["Singapore"],
        "workModes": ["Remote"],
        "careerStage": "Mid",
    }
    polluted = {
        **base_profile,
        "gender": "female",
        "nationality": "PK",
        "ethnicity": "Asian",
        "religion": "Islam",
        "age": 29,
        "first": "Aisha",
        "last": "Khan",
    }
    a = match_job_to_candidate(job, profile=base_profile)
    b = match_job_to_candidate(job, profile=polluted)
    assert a.algorithm_version == b.algorithm_version == MATCH_ALGORITHM_VERSION
    assert a.overall_score == b.overall_score
    assert a.skills_matched == b.skills_matched
    blob = " ".join(str(v) for v in (b.ranking_signals or {}).values()).lower()
    for word in ("gender", "nationality", "ethnicity", "religion", "aisha"):
        assert word not in blob


def test_name_only_difference_does_not_change_score():
    job = _job()
    profile = {
        "skills": ["Python"],
        "careerStage": "Mid",
        "locations": ["Singapore"],
    }
    a = match_job_to_candidate(job, profile={**profile, "first": "Ada", "last": "Lovelace"})
    b = match_job_to_candidate(job, profile={**profile, "first": "Grace", "last": "Hopper"})
    assert a.overall_score == b.overall_score
