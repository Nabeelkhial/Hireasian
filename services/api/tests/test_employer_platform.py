"""Phase 8 employer platform — org isolation, jobs, ATS, privacy, RBAC."""

from __future__ import annotations

import os
import uuid

os.environ["TYPESENSE_ENABLED"] = "0"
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
from app.platform.outbox import Outbox  # noqa: F401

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


def _clear():
    session = TestingSession()
    for table in reversed(Base.metadata.sorted_tables):
        session.execute(table.delete())
    session.commit()
    session.close()


def _register_employer(email: str = "recruiter@acme.example.com", company: str = "Acme Corp"):
    app.dependency_overrides[get_session] = override_get_session
    r = client.post(
        "/api/v1/employer/auth/register",
        json={
            "email": email,
            "password": "password1",
            "first": "Rec",
            "company_name": company,
            "website": "https://acme.example.com",
        },
    )
    assert r.status_code == 200, r.text
    body = r.json()
    return body["access_token"], body["organizations"][0]["id"]


def _register_candidate(email: str = "cand@example.com"):
    r = client.post(
        "/api/v1/auth/register",
        json={"email": email, "password": "password1", "first": "Cand"},
    )
    assert r.status_code == 200, r.text
    return r.json()["access_token"]


def test_employer_register_and_org_isolation():
    _clear()
    t1, org1 = _register_employer("a@one.example.com", "One Inc")
    t2, org2 = _register_employer("b@two.example.com", "Two Inc")
    assert org1 != org2
    # Org2 cannot read org1
    r = client.get(
        f"/api/v1/employer/orgs/{org1}",
        headers={"Authorization": f"Bearer {t2}"},
    )
    assert r.status_code == 403


def test_job_lifecycle_unverified_not_auto_published():
    _clear()
    token, org_id = _register_employer()
    headers = {"Authorization": f"Bearer {token}"}
    created = client.post(
        f"/api/v1/employer/orgs/{org_id}/jobs",
        headers=headers,
        json={
            "title": "Backend Engineer",
            "description_text": "Build APIs",
            "skills": ["Python"],
            "location": "Singapore",
        },
    )
    assert created.status_code == 200, created.text
    job_id = created.json()["data"]["id"]
    assert created.json()["data"]["posting_status"] == "draft"
    assert created.json()["data"]["ownership"] == "employer"

    pub = client.post(
        f"/api/v1/employer/orgs/{org_id}/jobs/{job_id}/publish",
        headers=headers,
    )
    assert pub.status_code == 200
    assert pub.json()["data"]["posting_status"] == "pending_review"
    assert pub.json()["data"]["is_active"] is False

    # Not visible on public jobs list
    public = client.get("/api/v1/jobs")
    assert all(j["id"] != job_id for j in public.json()["data"])


def test_verified_publish_and_candidate_apply_ats():
    _clear()
    token, org_id = _register_employer("v@acme.example.com")
    headers = {"Authorization": f"Bearer {token}"}
    # Force verify in DB
    session = TestingSession()
    org = session.get(Organization, uuid.UUID(org_id))
    org.verification_status = "verified"
    session.commit()
    session.close()

    created = client.post(
        f"/api/v1/employer/orgs/{org_id}/jobs",
        headers=headers,
        json={"title": "PM", "description_text": "Ship product", "skills": ["Roadmaps"]},
    )
    job_id = created.json()["data"]["id"]
    pub = client.post(
        f"/api/v1/employer/orgs/{org_id}/jobs/{job_id}/publish",
        headers=headers,
    )
    assert pub.json()["data"]["posting_status"] == "published"
    assert pub.json()["data"]["is_active"] is True

    cand_token = _register_candidate("apply@example.com")
    apply = client.post(
        f"/api/v1/employer/apply/{job_id}",
        headers={"Authorization": f"Bearer {cand_token}"},
    )
    assert apply.status_code == 200, apply.text
    assert apply.json()["data"]["stage"] == "applied"

    apps = client.get(
        f"/api/v1/employer/orgs/{org_id}/jobs/{job_id}/applicants",
        headers=headers,
    )
    assert apps.status_code == 200
    assert apps.json()["meta"]["count"] == 1
    # Contact hidden until unlocked summary path
    assert "email" not in (apps.json()["data"][0].get("candidate") or {})

    ats_id = apps.json()["data"][0]["id"]
    stage = client.patch(
        f"/api/v1/employer/orgs/{org_id}/ats/{ats_id}/stage",
        headers=headers,
        json={"stage": "shortlisted", "note": "Strong overlap"},
    )
    assert stage.status_code == 200
    assert stage.json()["data"]["stage"] == "shortlisted"


def test_talent_requires_opt_in():
    _clear()
    token, org_id = _register_employer("talent@acme.example.com")
    headers = {"Authorization": f"Bearer {token}"}
    cand_token = _register_candidate("hidden@example.com")
    # Not discoverable by default
    r = client.get(
        f"/api/v1/employer/orgs/{org_id}/talent",
        headers=headers,
    )
    assert r.status_code == 200
    assert r.json()["meta"]["count"] == 0

    client.patch(
        "/api/v1/employer/candidate/privacy",
        headers={"Authorization": f"Bearer {cand_token}"},
        json={"discoverable_to_employers": True},
    )
    r2 = client.get(
        f"/api/v1/employer/orgs/{org_id}/talent",
        headers=headers,
    )
    assert r2.json()["meta"]["count"] >= 1
    assert r2.json()["meta"]["contact_hidden"] is True
    assert "email" not in r2.json()["data"][0]


def test_invite_role_and_readonly_cannot_write_jobs():
    _clear()
    owner_token, org_id = _register_employer("owner@acme.example.com")
    owner_h = {"Authorization": f"Bearer {owner_token}"}
    inv = client.post(
        f"/api/v1/employer/orgs/{org_id}/invites",
        headers=owner_h,
        json={"email": "reader@acme.example.com", "role": "readonly"},
    )
    assert inv.status_code == 200
    invite_token = inv.json()["data"]["token"]

    # Register invitee and accept
    reg = client.post(
        "/api/v1/employer/auth/register",
        json={
            "email": "reader@acme.example.com",
            "password": "password1",
            "company_name": "Other Co",
        },
    )
    reader_token = reg.json()["access_token"]
    acc = client.post(
        f"/api/v1/employer/invites/accept?token={invite_token}",
        headers={"Authorization": f"Bearer {reader_token}"},
    )
    assert acc.status_code == 200

    denied = client.post(
        f"/api/v1/employer/orgs/{org_id}/jobs",
        headers={"Authorization": f"Bearer {reader_token}"},
        json={"title": "Nope", "description_text": "x"},
    )
    assert denied.status_code == 403


def test_candidate_token_rejected_on_employer_routes():
    _clear()
    cand = _register_candidate("onlycand@example.com")
    r = client.get(
        "/api/v1/employer/me",
        headers={"Authorization": f"Bearer {cand}"},
    )
    assert r.status_code in (401, 403)


def test_message_delivery_not_claimed():
    _clear()
    token, org_id = _register_employer("msg@acme.example.com")
    headers = {"Authorization": f"Bearer {token}"}
    session = TestingSession()
    org = session.get(Organization, uuid.UUID(org_id))
    org.verification_status = "verified"
    session.commit()
    session.close()
    job = client.post(
        f"/api/v1/employer/orgs/{org_id}/jobs",
        headers=headers,
        json={"title": "Eng", "description_text": "Go"},
    ).json()["data"]
    client.post(f"/api/v1/employer/orgs/{org_id}/jobs/{job['id']}/publish", headers=headers)
    cand_token = _register_candidate("msgcand@example.com")
    apply = client.post(
        f"/api/v1/employer/apply/{job['id']}",
        headers={"Authorization": f"Bearer {cand_token}"},
    )
    cand_id = apply.json()["data"]["candidate_id"]
    msg = client.post(
        f"/api/v1/employer/orgs/{org_id}/messages",
        headers=headers,
        json={
            "candidate_id": cand_id,
            "body": "Interview next week?",
            "channel": "email",
            "ats_application_id": apply.json()["data"]["id"],
        },
    )
    assert msg.status_code == 200
    assert msg.json()["data"]["delivery_status"] == "queued"
    assert msg.json()["data"]["provider_message_id"] is None


def test_agent_created_inactive():
    _clear()
    token, org_id = _register_employer("agent@acme.example.com")
    r = client.post(
        f"/api/v1/employer/orgs/{org_id}/agents",
        headers={"Authorization": f"Bearer {token}"},
        json={"name": "Sourcing Bot"},
    )
    assert r.status_code == 200
    assert r.json()["data"]["is_active"] is False
    assert r.json()["data"]["requires_human_approval"] is True
