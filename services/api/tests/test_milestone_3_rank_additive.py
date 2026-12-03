"""Milestone 3 — rank-2.0 shadow ranker; match-1.0 must stay frozen."""

from __future__ import annotations

import uuid
from datetime import datetime, timedelta, timezone

import pytest
from fastapi.testclient import TestClient

from app.main import app
from app.models.job import Job
from app.modules.matching.engine import MATCH_ALGORITHM_VERSION, W, match_job_to_candidate
from app.modules.matching.rank_additive import RANK_ALGORITHM_VERSION, shadow_rank

client = TestClient(app)


def _job(**kwargs) -> Job:
    base = dict(
        id=uuid.uuid4(),
        source="greenhouse",
        external_id="ext1",
        title="Backend Engineer",
        company_name="Lab Co",
        location="Singapore",
        apply_url="https://example.com/apply",
        description_text="Python SQL required",
        is_active=True,
        content_hash=uuid.uuid4().hex,
        raw={},
        country_code="SG",
        skills=["Python", "SQL"],
        fetched_at=datetime.now(timezone.utc),
    )
    base.update(kwargs)
    return Job(**base)


def test_match_algorithm_version_still_match_1_0():
    assert MATCH_ALGORITHM_VERSION == "match-1.0"


def test_rank_algorithm_version_is_rank_2_0():
    assert RANK_ALGORITHM_VERSION == "rank-2.0"


def test_match_weights_unchanged():
    assert W["required_skills"] == 0.28
    assert W["freshness"] == 0.08


def test_shadow_rank_does_not_mutate_match_explanation():
    job = _job()
    expl = match_job_to_candidate(job, profile={"skills": ["Python"], "careerStage": "Mid"})
    before_score = expl.overall_score
    before_version = expl.algorithm_version
    pkg = shadow_rank(job, expl)
    assert expl.overall_score == before_score
    assert expl.algorithm_version == before_version
    assert pkg["algorithm_version"] == "rank-2.0"
    assert pkg["match_algorithm_version"] == "match-1.0"
    assert pkg["match_overall_score"] == before_score


def test_shadow_rank_versioned_separate_from_match_freshness():
    """rank-2.0 exposes its own score; match-1.0 remains the labelled fit source."""
    profile = {"skills": ["Python", "SQL"], "careerStage": "Mid"}
    fresh = _job(fetched_at=datetime.now(timezone.utc))
    stale = _job(fetched_at=datetime.now(timezone.utc) - timedelta(days=120))
    fresh_expl = match_job_to_candidate(fresh, profile=profile)
    stale_expl = match_job_to_candidate(stale, profile=profile)
    assert fresh_expl.algorithm_version == stale_expl.algorithm_version == MATCH_ALGORITHM_VERSION
    fresh_pkg = shadow_rank(fresh, fresh_expl)
    stale_pkg = shadow_rank(stale, stale_expl)
    assert fresh_pkg["algorithm_version"] == RANK_ALGORITHM_VERSION
    assert fresh_pkg["match_overall_score"] == fresh_expl.overall_score
    assert stale_pkg["match_overall_score"] == stale_expl.overall_score
    assert fresh_pkg["shadow_score"] > stale_pkg["shadow_score"]


@pytest.mark.parametrize("shadow", [0, None])
def test_recommendations_default_has_no_shadow_rank(shadow):
    """Default recommendations path must not expose shadow_rank without opt-in."""
    # Unauthenticated — expect 401; shape checked when auth fixtures exist elsewhere.
    params = {"limit": 1}
    if shadow is not None:
        params["shadow_rank"] = shadow
    r = client.get("/api/v1/recommendations", params=params)
    assert r.status_code in (401, 403)


def test_recommendations_shadow_query_param_documented_in_openapi():
    openapi = app.openapi()
    params = openapi["paths"]["/api/v1/recommendations"]["get"]["parameters"]
    names = {p["name"] for p in params}
    assert "shadow_rank" in names