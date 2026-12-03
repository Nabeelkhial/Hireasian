"""Phase 16 — org interview calendar, ends_at validation, ops deletion review."""

from __future__ import annotations

import os
import uuid
from datetime import datetime, timedelta, timezone

import pytest

os.environ["TYPESENSE_ENABLED"] = "0"
os.environ["HIREASIAN_OPS_TOKEN"] = "test-ops-token"
os.environ["HIREASIAN_DISABLE_RATE_LIMIT"] = "1"

from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.db import get_session
from app.main import app
from app.models import Base, Candidate, Job  # noqa: F401
from app.models.application import Application  # noqa: F401
from app.models.ats import AtsApplication, AtsInterview  # noqa: F401
from app.models.employer import Organization, OrganizationDeletionRequest  # noqa: F401
from app.models.notification import Notification  # noqa: F401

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


@pytest.fixture(autouse=True)
def _bind_db():
    app.dependency_overrides[get_session] = override_get_session
    _clear()
    yield
    _clear()


def _clear():
    session = TestingSession()
    for table in reversed(Base.metadata.sorted_tables):
        session.execute(table.delete())
    session.commit()
    session.close()


def _employer(email: str, company: str = "Acme"):
    r = client.post(
        "/api/v1/employer/auth/register",
        json={"email": email, "password": "password1", "company_name": company},
    )
    assert r.status_code == 200, r.text
    b = r.json()
    return b["access_token"], b["organizations"][0]["id"]


def _cand(email: str):
    r = client.post(
        "/api/v1/auth/register",
        json={"email": email, "password": "password1", "first": "C"},
    )
    assert r.status_code == 200, r.text
    return r.json()["access_token"], r.json()["candidate"]["id"]


def _setup_ats():
    etok, org = _employer(f"p16-{uuid.uuid4().hex[:6]}@example.com")
    eh = {"Authorization": f"Bearer {etok}"}
    client.post(f"/api/v1/ops/organizations/{org}/verify?status_value=verified", headers=OPS)
    job = client.post(
        f"/api/v1/employer/orgs/{org}/jobs",
        headers=eh,
        json={"title": "Engineer", "description_text": "Build"},
    ).json()["data"]
    client.post(f"/api/v1/employer/orgs/{org}/jobs/{job['id']}/publish", headers=eh)
    ctok, cid = _cand(f"cand16-{uuid.uuid4().hex[:6]}@example.com")
    ch = {"Authorization": f"Bearer {ctok}"}
    ats = client.post(f"/api/v1/employer/apply/{job['id']}", headers=ch).json()["data"]
    return etok, org, eh, ctok, cid, ch, job, ats


def test_schedule_requires_ends_after_start():
    _, org, eh, _, _, _, _, ats = _setup_ats()
    start = datetime.now(timezone.utc) + timedelta(days=1)
    bad = client.post(
        f"/api/v1/employer/orgs/{org}/ats/{ats['id']}/interviews",
        headers=eh,
        json={
            "scheduled_at": start.isoformat(),
            "ends_at": (start - timedelta(minutes=10)).isoformat(),
            "timezone": "Asia/Singapore",
            "interview_type": "video",
        },
    )
    assert bad.status_code == 422
    ok = client.post(
        f"/api/v1/employer/orgs/{org}/ats/{ats['id']}/interviews",
        headers=eh,
        json={
            "scheduled_at": start.isoformat(),
            "ends_at": (start + timedelta(minutes=45)).isoformat(),
            "timezone": "Asia/Singapore",
            "interview_type": "video",
            "participants": [{"email": "a@ex.com", "name": "A"}],
            "notes": "internal only",
        },
    )
    assert ok.status_code == 200, ok.text
    data = ok.json()["data"]
    assert data["ends_at"] is not None
    assert data["notes"] == "internal only"
    assert data["invitation_delivery"] == "not_sent"


def test_org_interview_list_and_candidate_hides_notes():
    _, org, eh, ctok, cid, _, _, ats = _setup_ats()
    start = datetime.now(timezone.utc) + timedelta(days=2)
    scheduled = client.post(
        f"/api/v1/employer/orgs/{org}/ats/{ats['id']}/interviews",
        headers=eh,
        json={
            "scheduled_at": start.isoformat(),
            "timezone": "UTC",
            "interview_type": "phone",
            "notes": "secret employer note",
        },
    )
    assert scheduled.status_code == 200, scheduled.text
    listing = client.get(
        f"/api/v1/employer/orgs/{org}/interviews?when=upcoming",
        headers=eh,
    )
    assert listing.status_code == 200, listing.text
    assert listing.json()["meta"]["count"] >= 1
    assert "secret employer note" in listing.json()["data"][0]["notes"]

    session = TestingSession()
    ats_row = session.get(AtsApplication, uuid.UUID(ats["id"]))
    cand_row = session.get(Candidate, ats_row.candidate_id)
    app_row = Application(
        id=uuid.uuid4(),
        device_id=cand_row.auth_sub,
        job_id=ats_row.job_id,
        mode="quick",
        status="applied",
    )
    session.add(app_row)
    session.commit()
    app_id = str(app_row.id)
    session.close()

    status = client.get(
        f"/api/v1/applications/{app_id}/interview-status",
        headers={"Authorization": f"Bearer {ctok}"},
    )
    assert status.status_code == 200, status.text
    body = status.json()["data"]
    assert body["has_interview"] is True
    assert "notes" not in body["interviews"][0]
    assert cid  # used setup cand id


def test_ops_deletion_approve_reject_no_hard_delete():
    et, org = _employer(f"e-{uuid.uuid4().hex[:8]}@ex.com")
    req = client.post(
        f"/api/v1/employer/orgs/{org}/deletion-requests",
        headers={"Authorization": f"Bearer {et}"},
    )
    assert req.status_code == 200, req.text
    request_id = req.json()["data"]["id"]

    # Employer cannot use ops routes
    forbidden = client.get(
        "/api/v1/ops/organizations/deletion-requests",
        headers={"Authorization": f"Bearer {et}"},
    )
    assert forbidden.status_code in (401, 403, 422)

    queue = client.get("/api/v1/ops/organizations/deletion-requests", headers=OPS)
    assert queue.status_code == 200, queue.text
    assert any(r["id"] == request_id for r in queue.json()["data"])

    short = client.post(
        f"/api/v1/ops/organizations/deletion-requests/{request_id}/decide",
        headers=OPS,
        json={"decision": "approve", "reason": "short", "reviewed_by": "ops"},
    )
    assert short.status_code == 422

    assigned = client.post(
        f"/api/v1/ops/organizations/deletion-requests/{request_id}/assign",
        headers=OPS,
        json={"assigned_to": "reviewer-1"},
    )
    assert assigned.status_code == 200, assigned.text
    assert assigned.json()["data"]["status"] == "processing"

    approved = client.post(
        f"/api/v1/ops/organizations/deletion-requests/{request_id}/decide",
        headers=OPS,
        json={
            "decision": "approve",
            "reason": "Retention review complete — purge deferred",
            "reviewed_by": "ops-lead",
        },
    )
    assert approved.status_code == 200, approved.text
    assert approved.json()["data"]["status"] == "approved"
    assert approved.json()["data"]["organization_deleted"] is False

    # Org still exists
    org_get = client.get(
        f"/api/v1/employer/orgs/{org}",
        headers={"Authorization": f"Bearer {et}"},
    )
    assert org_get.status_code == 200

    detail = client.get(
        f"/api/v1/ops/organizations/deletion-requests/{request_id}",
        headers=OPS,
    )
    assert detail.status_code == 200
    assert len(detail.json()["history"]) >= 1


def test_ops_reject_deletion_request():
    et, org = _employer(f"e-{uuid.uuid4().hex[:8]}@ex.com")
    req = client.post(
        f"/api/v1/employer/orgs/{org}/deletion-requests",
        headers={"Authorization": f"Bearer {et}"},
    )
    request_id = req.json()["data"]["id"]
    rejected = client.post(
        f"/api/v1/ops/organizations/deletion-requests/{request_id}/decide",
        headers=OPS,
        json={
            "decision": "reject",
            "reason": "Insufficient legal basis for deletion",
            "reviewed_by": "ops",
        },
    )
    assert rejected.status_code == 200
    assert rejected.json()["data"]["status"] == "rejected"
