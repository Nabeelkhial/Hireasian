"""Phase 21 — autonomous apply: consent, policy, swipe enqueue, in-platform E2E, fixtures."""

from __future__ import annotations

import json
import os
import uuid
from datetime import datetime, timedelta, timezone
from pathlib import Path

os.environ["TYPESENSE_ENABLED"] = "0"
os.environ["HIREASIAN_DISABLE_RATE_LIMIT"] = "1"

from fastapi.testclient import TestClient
from sqlalchemy import create_engine, select
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.db import get_session
from app.main import app
from app.models import Base, Candidate, Job  # noqa: F401
from app.models.application import Application
from app.models.ats import AtsApplication  # noqa: F401
from app.models.autonomous_apply import AutonomousApplyConsent  # noqa: F401
from app.models.employer import (  # noqa: F401
    EmployerUser,
    Organization,
    OrganizationMembership,
)
from app.modules.autonomous_apply.adapters.greenhouse import GreenhouseAdapter
from app.modules.autonomous_apply.adapters.lever import LeverAdapter
from app.modules.autonomous_apply.prepare import prepare_answers
from app.modules.autonomous_apply.consent import grant_consent
from app.platform.outbox import Outbox  # noqa: F401

engine = create_engine(
    "sqlite+pysqlite:///:memory:",
    connect_args={"check_same_thread": False},
    poolclass=StaticPool,
)
TestingSession = sessionmaker(bind=engine, autoflush=False, autocommit=False)
Base.metadata.create_all(engine)

FIXTURES = Path(__file__).parent / "fixtures" / "ats"


def override_get_session():
    session = TestingSession()
    try:
        yield session
    finally:
        session.close()


app.dependency_overrides[get_session] = override_get_session
client = TestClient(app)


def _clear():
    session = TestingSession()
    for table in reversed(Base.metadata.sorted_tables):
        session.execute(table.delete())
    session.commit()
    session.close()


def _cand(email: str, *, plan: str = "yearly") -> tuple[str, dict[str, str]]:
    """Returns (access_token, headers)."""
    app.dependency_overrides[get_session] = override_get_session
    r = client.post(
        "/api/v1/auth/register",
        json={"email": email, "password": "password1", "first": "Auto", "last": "Apply"},
    )
    assert r.status_code == 200, r.text
    token = r.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}
    client.post("/api/v1/entitlements/plan", json={"plan": plan}, headers=headers)
    resume = client.post(
        "/api/v1/resumes/from-template",
        headers=headers,
        json={
            "template_id": "classic",
            "summary": "Engineer",
            "experience": [
                {"title": "Engineer", "company": "Acme", "dates": "2020", "bullets": ["Shipped APIs"]}
            ],
            "skills": ["Python"],
            "education": [],
            "projects": [],
        },
    )
    assert resume.status_code == 200, resume.text
    # Confirm facts for tailor + set country via profile patch if available
    session = TestingSession()
    c = session.scalar(select(Candidate).where(Candidate.email == email.lower()))
    if c is None:
        c = session.scalars(select(Candidate)).first()
    assert c is not None, "candidate missing after register"
    c.country = "Singapore"
    facts = list(c.resume_facts or [])
    for f in facts:
        if isinstance(f, dict):
            f["confirmed"] = True
    if not facts:
        facts = [{"kind": "skill", "value": "Python", "confirmed": True, "source": "resume"}]
    c.resume_facts = facts
    session.commit()
    session.close()
    return token, headers


def _employer_job() -> tuple[str, str, str]:
    """Returns employer_token, org_id, job_id."""
    email = f"emp-{uuid.uuid4().hex[:8]}@acme.example.com"
    r = client.post(
        "/api/v1/employer/auth/register",
        json={"email": email, "password": "password1", "company_name": "Acme Auto"},
    )
    assert r.status_code == 200, r.text
    body = r.json()
    token = body["access_token"]
    org_id = body["organizations"][0]["id"]
    # Verify + publish job
    os.environ["HIREASIAN_OPS_TOKEN"] = "test-ops-token"
    client.post(
        f"/api/v1/ops/organizations/{org_id}/verify?status_value=verified",
        headers={"X-Ops-Token": "test-ops-token"},
    )
    jr = client.post(
        f"/api/v1/employer/orgs/{org_id}/jobs",
        headers={"Authorization": f"Bearer {token}"},
        json={
            "title": "Backend Engineer",
            "location": "Singapore",
            "description_text": "Build APIs",
            "employment_type": "full_time",
        },
    )
    assert jr.status_code == 200, jr.text
    job_id = jr.json()["data"]["id"]
    pub = client.post(
        f"/api/v1/employer/orgs/{org_id}/jobs/{job_id}/publish",
        headers={"Authorization": f"Bearer {token}"},
    )
    assert pub.status_code == 200, pub.text
    # Ensure freshness
    session = TestingSession()
    job = session.get(Job, uuid.UUID(job_id))
    job.fetched_at = datetime.now(timezone.utc)
    job.is_active = True
    session.commit()
    session.close()
    return token, org_id, job_id


def test_capabilities_list():
    _clear()
    r = client.get("/api/v1/autonomous-apply/capabilities")
    assert r.status_code == 200
    providers = {x["provider"] for x in r.json()["data"]}
    assert "hireasian" in providers
    assert "greenhouse" in providers
    ha = next(x for x in r.json()["data"] if x["adapter_id"] == "hireasian_inplatform")
    assert ha["submission"] is True
    gh = next(x for x in r.json()["data"] if x["adapter_id"] == "greenhouse")
    assert gh["submission"] is False


def test_consent_required_fields_and_revoke():
    _clear()
    token, headers = _cand("consent21@example.com")
    bad = client.put(
        "/api/v1/autonomous-apply/consent",
        headers=headers,
        json={
            "channels": ["hireasian_inplatform"],
            "work_authorization_instructions": "",
        },
    )
    assert bad.status_code == 422

    ok = client.put(
        "/api/v1/autonomous-apply/consent",
        headers=headers,
        json={
            "channels": ["hireasian_inplatform"],
            "work_authorization_instructions": "Authorized to work in Singapore",
            "answer_generation_authorized": True,
            "daily_limit": 5,
            "monthly_limit": 40,
            "enable_autonomous_mode": True,
        },
    )
    assert ok.status_code == 200, ok.text
    assert ok.json()["data"]["active"] is True
    assert ok.json()["application_mode"] == "autonomous"

    rev = client.post("/api/v1/autonomous-apply/consent/revoke", headers=headers)
    assert rev.status_code == 200
    assert rev.json()["data"]["revoked_at"] is not None


def test_swipe_does_not_enqueue_without_consent():
    _clear()
    token, headers = _cand("noconsent21@example.com")
    _, _, job_id = _employer_job()
    # auth_sub == device for local accounts
    session = TestingSession()
    c = session.scalar(select(Candidate).where(Candidate.email == "noconsent21@example.com"))
    device = c.auth_sub
    session.close()
    r = client.post(
        "/api/v1/swipes",
        json={"job_id": job_id, "decision": "interested"},
        headers={"X-Device-Id": device, **headers},
    )
    assert r.status_code == 200
    auto = r.json().get("autonomous_apply")
    # Mode still assisted → no enqueue object or enqueued false
    assert auto is None or auto.get("enqueued") is False


def test_inplatform_swipe_to_applied_e2e():
    _clear()
    token, headers = _cand(f"auto21-{uuid.uuid4().hex[:6]}@example.com")
    client.put(
        "/api/v1/autonomous-apply/consent",
        headers=headers,
        json={
            "channels": ["hireasian_inplatform"],
            "work_authorization_instructions": "Citizen — no sponsorship required",
            "answer_generation_authorized": True,
            "permitted_locations": ["*"],
            "permitted_job_categories": ["*"],
            "enable_autonomous_mode": True,
        },
    )
    _, org_id, job_id = _employer_job()
    session = TestingSession()
    c = session.scalars(select(Candidate)).first()
    device = c.auth_sub
    session.close()

    swipe = client.post(
        "/api/v1/swipes",
        json={"job_id": job_id, "decision": "priority"},
        headers={"X-Device-Id": device, "Authorization": f"Bearer {token}"},
    )
    assert swipe.status_code == 200, swipe.text
    auto = swipe.json()["autonomous_apply"]
    assert auto and auto["enqueued"] is True, auto
    app_id = auto["application_id"]

    proc = client.post(
        f"/api/v1/autonomous-apply/applications/{app_id}/process",
        headers=headers,
    )
    assert proc.status_code == 200, proc.text
    assert proc.json()["data"]["ok"] is True
    assert proc.json()["data"]["status"] == "applied"

    q = client.get("/api/v1/autonomous-apply/queue", headers=headers)
    assert q.status_code == 200
    row = next(x for x in q.json()["data"] if x["id"] == app_id)
    assert row["status"] == "applied"
    assert row["confirmed"] is True
    assert row["provider_reference"]

    session = TestingSession()
    ats = session.scalars(select(AtsApplication)).all()
    assert len(ats) == 1
    assert str(ats[0].organization_id) == org_id
    session.close()


def test_duplicate_prevented():
    _clear()
    token, headers = _cand(f"dup21-{uuid.uuid4().hex[:6]}@example.com")
    client.put(
        "/api/v1/autonomous-apply/consent",
        headers=headers,
        json={
            "channels": ["hireasian_inplatform"],
            "work_authorization_instructions": "Authorized",
            "answer_generation_authorized": True,
            "enable_autonomous_mode": True,
        },
    )
    _, _, job_id = _employer_job()
    session = TestingSession()
    c = session.scalars(select(Candidate)).first()
    device = c.auth_sub
    session.close()
    for _ in range(2):
        client.post(
            "/api/v1/swipes",
            json={"job_id": job_id, "decision": "interested"},
            headers={"X-Device-Id": device, "Authorization": f"Bearer {token}"},
        )
    # process first
    q = client.get("/api/v1/autonomous-apply/queue", headers=headers).json()["data"]
    app_id = q[0]["id"]
    client.post(f"/api/v1/autonomous-apply/applications/{app_id}/process", headers=headers)
    # second enqueue should refuse
    again = client.post(
        "/api/v1/swipes",
        json={"job_id": job_id, "decision": "priority"},
        headers={"X-Device-Id": device, "Authorization": f"Bearer {token}"},
    )
    assert again.json()["autonomous_apply"]["enqueued"] is False


def test_revoked_consent_blocks_process():
    _clear()
    token, headers = _cand(f"rev21-{uuid.uuid4().hex[:6]}@example.com")
    client.put(
        "/api/v1/autonomous-apply/consent",
        headers=headers,
        json={
            "channels": ["hireasian_inplatform"],
            "work_authorization_instructions": "Authorized",
            "answer_generation_authorized": True,
            "enable_autonomous_mode": True,
        },
    )
    _, _, job_id = _employer_job()
    session = TestingSession()
    c = session.scalars(select(Candidate)).first()
    device = c.auth_sub
    session.close()
    swipe = client.post(
        "/api/v1/swipes",
        json={"job_id": job_id, "decision": "interested"},
        headers={"X-Device-Id": device, "Authorization": f"Bearer {token}"},
    )
    app_id = swipe.json()["autonomous_apply"]["application_id"]
    client.post("/api/v1/autonomous-apply/consent/revoke", headers=headers)
    proc = client.post(
        f"/api/v1/autonomous-apply/applications/{app_id}/process",
        headers=headers,
    )
    assert proc.json()["data"]["ok"] is False


def test_greenhouse_fixture_schema_and_auth_missing():
    schema = json.loads((FIXTURES / "greenhouse_schema.json").read_text())
    assert schema["provider"] == "greenhouse"
    adapter = GreenhouseAdapter()
    job = type("J", (), {"source": "greenhouse", "id": uuid.uuid4(), "raw": {"questions": []}})()
    assert adapter.supports(job)
    payload = adapter.prepare_submission(
        type("A", (), {"job_id": job.id})(),
        {"first": "A", "last": "B", "email": "a@b.com", "resume_text_hash": "x"},
        {"work_auth": "yes"},
    )
    val = adapter.validate_submission(payload, schema)
    assert val["ok"] is True
    # submit without key
    class Sess:
        def get(self, *a, **k):
            return job

    result = adapter.submit(type("A", (), {"job_id": job.id})(), payload, Sess())
    assert result.ok is False
    assert result.error_class == "auth_missing"


def test_lever_fixture_and_429_class():
    schema = json.loads((FIXTURES / "lever_schema.json").read_text())
    adapter = LeverAdapter()
    assert adapter.classify_error(type("R", (), {"status_code": 429})()) == "rate_limited"
    payload = adapter.prepare_submission(
        type("A", (), {})(),
        {"first": "A", "last": "B", "email": "a@b.com"},
        {"motivation": "hi"},
    )
    assert adapter.validate_submission(payload, schema)["ok"] is True


def test_prepare_never_invents_work_auth():
    session = TestingSession()
    # Use grant_consent helper offline
    c = Candidate(
        id=uuid.uuid4(),
        auth_sub="x",
        email="prep@example.com",
        first="P",
        last="R",
        resume_status="ready",
        resume_facts=[],
        profile={},
    )
    consent = type(
        "C",
        (),
        {
            "work_authorization_instructions": "Only explicit",
            "answer_generation_authorized": False,
        },
    )()
    out = prepare_answers(
        candidate=c,
        job=type("J", (), {"title": "T", "company_name": "C"})(),
        consent=consent,
        schema={"fields": [{"id": "sponsorship", "required": True, "label": "Need visa sponsorship?"}]},
    )
    assert out["answers"]["work_auth"] == "Only explicit"
    assert "sponsorship" in out["needs_review"]
    session.close()


def test_stale_job_ineligible():
    _clear()
    token, headers = _cand(f"stale21-{uuid.uuid4().hex[:6]}@example.com")
    client.put(
        "/api/v1/autonomous-apply/consent",
        headers=headers,
        json={
            "channels": ["hireasian_inplatform"],
            "work_authorization_instructions": "Authorized",
            "enable_autonomous_mode": True,
        },
    )
    _, _, job_id = _employer_job()
    session = TestingSession()
    job = session.get(Job, uuid.UUID(job_id))
    job.fetched_at = datetime.now(timezone.utc) - timedelta(hours=72)
    session.commit()
    session.close()
    el = client.get(f"/api/v1/autonomous-apply/eligibility/{job_id}", headers=headers)
    assert el.status_code == 200
    assert el.json()["data"]["eligible"] is False
    assert "job_stale" in el.json()["data"]["reasons"]


def test_campaign_create_requires_consent():
    _clear()
    token, headers = _cand(f"camp21-{uuid.uuid4().hex[:6]}@example.com")
    denied = client.post(
        "/api/v1/autonomous-apply/campaigns",
        headers=headers,
        json={"name": "SEA Eng", "filters": {"roles": ["engineer"]}},
    )
    assert denied.status_code == 422
    client.put(
        "/api/v1/autonomous-apply/consent",
        headers=headers,
        json={
            "channels": ["hireasian_inplatform"],
            "work_authorization_instructions": "Authorized",
            "enable_autonomous_mode": True,
        },
    )
    ok = client.post(
        "/api/v1/autonomous-apply/campaigns",
        headers=headers,
        json={"name": "SEA Eng", "filters": {"roles": ["engineer"], "countries": ["SG"]}},
    )
    assert ok.status_code == 200
    assert ok.json()["data"]["name"] == "SEA Eng"
