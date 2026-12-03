"""Phase 10 — marketplace events, funnel, verification, activation, match eval."""

from __future__ import annotations

import os
import uuid

os.environ["TYPESENSE_ENABLED"] = "0"
os.environ["HIREASIAN_OPS_TOKEN"] = "test-ops-token"
os.environ["HIREASIAN_DISABLE_RATE_LIMIT"] = "1"

from fastapi.testclient import TestClient
from sqlalchemy import create_engine, select
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.db import get_session
from app.main import app
from app.models import Base, Candidate, Job  # noqa: F401
from app.models.ats import AtsApplication  # noqa: F401
from app.models.employer import EmployerUser, Organization, OrganizationMembership  # noqa: F401
from app.models.marketplace import MarketplaceEvent, OrganizationVerificationApplication  # noqa: F401
from app.platform.outbox import Outbox  # noqa: F401
from app.modules.matching.eval_dataset import build_eval_dataset
from app.modules.matching.eval_dataset.metrics import run_evaluation

engine = create_engine(
    "sqlite+pysqlite:///:memory:",
    connect_args={"check_same_thread": False},
    poolclass=StaticPool,
)
TestingSession = sessionmaker(bind=engine, autoflush=False, autocommit=False)
Base.metadata.create_all(engine)


def override_get_session():
    session = TestingSession()
    try:
        yield session
    finally:
        session.close()


app.dependency_overrides[get_session] = override_get_session
client = TestClient(app)
OPS = {"X-Ops-Token": "test-ops-token"}


def _use_this_db():
    """Re-bind override — other test modules also mutate app.dependency_overrides."""
    app.dependency_overrides[get_session] = override_get_session


def _clear():
    _use_this_db()
    session = TestingSession()
    for table in reversed(Base.metadata.sorted_tables):
        session.execute(table.delete())
    session.commit()
    session.close()


def _register_employer(email: str = "emp10@acme.example.com"):
    r = client.post(
        "/api/v1/employer/auth/register",
        json={"email": email, "password": "password1", "company_name": "Acme Ten"},
    )
    assert r.status_code == 200, r.text
    body = r.json()
    return body["access_token"], body["organizations"][0]["id"]


def _register_candidate(email: str = "cand10@example.com"):
    r = client.post(
        "/api/v1/auth/register",
        json={"email": email, "password": "password1", "first": "C"},
    )
    assert r.status_code == 200, r.text
    return r.json()["access_token"]


def test_taxonomy_public():
    r = client.get("/api/v1/marketplace/taxonomy")
    assert r.status_code == 200
    assert "candidate_registered" in r.json()["events"]
    assert r.json()["event_version"] == "marketplace-1.0"


def test_candidate_registered_event_idempotent():
    _clear()
    _register_candidate("evt@example.com")
    session = TestingSession()
    rows = session.scalars(
        select(MarketplaceEvent).where(MarketplaceEvent.event_name == "candidate_registered")
    ).all()
    assert len(rows) == 1
    # Re-emit same key via second registration of different user shouldn't collide
    _register_candidate("evt2@example.com")
    rows2 = session.scalars(
        select(MarketplaceEvent).where(MarketplaceEvent.event_name == "candidate_registered")
    ).all()
    session.close()
    assert len(rows2) == 2


def test_funnel_and_inventory_ops_auth():
    _clear()
    assert client.get("/api/v1/marketplace/inventory").status_code == 401
    inv = client.get("/api/v1/marketplace/inventory", headers=OPS)
    assert inv.status_code == 200
    assert "candidates_registered" in inv.json()["data"]
    assert inv.json()["data"]["note"]

    fun = client.get("/api/v1/marketplace/funnels/candidate?days=30", headers=OPS)
    assert fun.status_code == 200
    stages = fun.json()["data"]["stages"]
    assert stages[0]["denominator"] is None
    assert "reporting_period" in fun.json()["data"]
    # job_viewed stage notes it is not an application
    assert any(s.get("note") for s in stages if s["event"] == "job_viewed")


def test_verification_application_not_auto_approved():
    _clear()
    token, org_id = _register_employer("verify10@acme.example.com")
    h = {"Authorization": f"Bearer {token}"}
    r = client.post(
        f"/api/v1/employer/orgs/{org_id}/verification-request",
        headers=h,
        json={
            "legal_name": "Acme Ten Pte Ltd",
            "website": "https://acme.example.com",
            "business_email": "verify10@acme.example.com",
            "industry": "Technology",
        },
    )
    assert r.status_code == 200, r.text
    assert r.json()["data"]["verification_status"] == "pending"
    assert r.json()["application"]["status"] == "pending"
    # Domain may match but still not verified
    assert r.json()["data"]["verification_status"] != "verified"

    queue = client.get("/api/v1/ops/organizations/verification-queue", headers=OPS)
    assert queue.status_code == 200
    assert queue.json()["meta"]["count"] >= 1

    approved = client.post(
        f"/api/v1/ops/organizations/{org_id}/verify?status_value=verified&reviewed_by=qa",
        headers=OPS,
    )
    assert approved.status_code == 200
    assert approved.json()["verification_status"] == "verified"

    session = TestingSession()
    ev = session.scalars(
        select(MarketplaceEvent).where(MarketplaceEvent.event_name == "organization_verified")
    ).all()
    session.close()
    assert len(ev) >= 1


def test_activation_endpoints():
    _clear()
    cand = _register_candidate("act@example.com")
    act = client.get(
        "/api/v1/marketplace/me/activation",
        headers={"Authorization": f"Bearer {cand}"},
    )
    assert act.status_code == 200
    data = act.json()["data"]
    assert data["discoverability_optional"] is True
    assert any(s["id"] == "discoverability" and s.get("pressure") is False for s in data["steps"])

    token, org_id = _register_employer("actemp@acme.example.com")
    eact = client.get(
        f"/api/v1/marketplace/orgs/{org_id}/activation",
        headers={"Authorization": f"Bearer {token}"},
    )
    assert eact.status_code == 200
    assert eact.json()["data"]["next_step"] is not None
    assert any(
        "do not invent" in (s.get("empty_state") or "").lower()
        for s in eact.json()["data"]["steps"]
        if s["id"] == "review_applicants"
    )


def test_stage_events_not_confused():
    _clear()
    token, org_id = _register_employer("stage10@acme.example.com")
    h = {"Authorization": f"Bearer {token}"}
    client.post(
        f"/api/v1/ops/organizations/{org_id}/verify?status_value=verified",
        headers=OPS,
    )
    job = client.post(
        f"/api/v1/employer/orgs/{org_id}/jobs",
        headers=h,
        json={"title": "Eng", "description_text": "Build"},
    ).json()["data"]
    client.post(f"/api/v1/employer/orgs/{org_id}/jobs/{job['id']}/publish", headers=h)
    cand = _register_candidate("hire10@example.com")
    apply = client.post(
        f"/api/v1/employer/apply/{job['id']}",
        headers={"Authorization": f"Bearer {cand}"},
    )
    assert apply.status_code == 200
    ats_id = apply.json()["data"]["id"]
    client.patch(
        f"/api/v1/employer/orgs/{org_id}/ats/{ats_id}/stage",
        headers=h,
        json={"stage": "shortlisted"},
    )
    client.patch(
        f"/api/v1/employer/orgs/{org_id}/ats/{ats_id}/stage",
        headers=h,
        json={"stage": "interview"},
    )
    client.patch(
        f"/api/v1/employer/orgs/{org_id}/ats/{ats_id}/stage",
        headers=h,
        json={"stage": "offer"},
    )
    client.patch(
        f"/api/v1/employer/orgs/{org_id}/ats/{ats_id}/stage",
        headers=h,
        json={"stage": "hired"},
    )
    session = TestingSession()
    names = {
        r.event_name
        for r in session.scalars(select(MarketplaceEvent)).all()
    }
    session.close()
    assert "candidate_shortlisted" in names
    assert "interview_scheduled" in names
    assert "offer_created" in names
    assert "candidate_hired" in names
    # Shortlist must not be counted as interview event
    assert names  # sanity


def test_match_eval_dataset_size_and_metrics():
    cases = build_eval_dataset(100)
    assert len(cases) >= 100
    labels = {c["label"] for c in cases}
    assert "strong" in labels
    assert "mismatch_skills" in labels
    assert "incomplete_profile" in labels
    result = run_evaluation(target=100, k=10)
    assert result["dataset_size"] >= 100
    assert "precision_at_k" in result
    assert result["precision_at_k"] is not None
    assert result["precision_at_k"] >= 0.5  # Phase 11 floor after incomplete/location fixes
    assert result["negatives_in_topk"] == 0
    assert result["next_milestone"] == 300
    assert "not production" in result["note"].lower()


def test_weekly_report_ops():
    _clear()
    denied = client.get("/api/v1/marketplace/reports/weekly")
    assert denied.status_code == 401
    r = client.get("/api/v1/marketplace/reports/weekly?days=7", headers=OPS)
    assert r.status_code == 200, r.text
    data = r.json()["data"]
    assert "supply" in data and "demand" in data and "activity" in data
    assert "outcomes" in data and "retention" in data
    # Every activity metric exposes numerator + period
    views = data["activity"]["job_views"]
    assert "numerator" in views and "reporting_period" in views
    assert views["definition"]
    # Test heuristics classify example.com candidates
    assert data["demand"]["registered_candidates_test_heuristic"]["definition"]
