"""Phase 15 — interviews, export, deletion requests."""

from __future__ import annotations

import os
import uuid
from datetime import datetime, timedelta, timezone

import pytest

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
    etok, org = _employer(f"iv-{uuid.uuid4().hex[:6]}@example.com")
    eh = {"Authorization": f"Bearer {etok}"}
    client.post(f"/api/v1/ops/organizations/{org}/verify?status_value=verified", headers=OPS)
    job = client.post(
        f"/api/v1/employer/orgs/{org}/jobs",
        headers=eh,
        json={"title": "Engineer", "description_text": "Build"},
    ).json()["data"]
    client.post(f"/api/v1/employer/orgs/{org}/jobs/{job['id']}/publish", headers=eh)
    ctok, cid = _cand(f"cand-{uuid.uuid4().hex[:6]}@example.com")
    ch = {"Authorization": f"Bearer {ctok}"}
    ats = client.post(f"/api/v1/employer/apply/{job['id']}", headers=ch).json()["data"]
    return etok, org, eh, ctok, cid, ch, job, ats


def test_interview_schedule_cancel_candidate_visibility():
    _, org, eh, ctok, _, _, _, ats = _setup_ats()
    when = (datetime.now(timezone.utc) + timedelta(days=3)).isoformat()
    sched = client.post(
        f"/api/v1/employer/orgs/{org}/ats/{ats['id']}/interviews",
        headers=eh,
        json={
            "scheduled_at": when,
            "timezone": "Asia/Karachi",
            "interview_type": "video",
            "notes": "Internal recruiter notes",
            "participants": [{"email": "recruiter@acme.example.com", "name": "Rec"}],
        },
    )
    assert sched.status_code == 200, sched.text
    iid = sched.json()["data"]["id"]
    assert sched.json()["data"]["notes"] == "Internal recruiter notes"

    listed = client.get(
        f"/api/v1/employer/orgs/{org}/ats/{ats['id']}/interviews",
        headers=eh,
    )
    assert listed.status_code == 200
    assert listed.json()["meta"]["count"] == 1

    dup = client.post(
        f"/api/v1/employer/orgs/{org}/ats/{ats['id']}/interviews",
        headers=eh,
        json={"scheduled_at": when, "interview_type": "phone"},
    )
    assert dup.status_code == 409

    session = TestingSession()
    ats_row = session.get(AtsApplication, uuid.UUID(ats["id"]))
    cand_row = session.get(Candidate, ats_row.candidate_id)
    notifs = session.scalars(
        select(Notification).where(Notification.candidate_id == cand_row.id)
    ).all()
    assert any(n.kind == "interview_scheduled" for n in notifs)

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
    assert status.status_code == 200
    body = status.json()["data"]
    assert body["has_interview"] is True
    assert "notes" not in (body["interviews"][0] if body["interviews"] else {})

    cancelled = client.post(
        f"/api/v1/employer/orgs/{org}/ats/{ats['id']}/interviews/{iid}/cancel",
        headers=eh,
    )
    assert cancelled.status_code == 200
    assert cancelled.json()["data"]["status"] == "cancelled"


def test_interview_cross_org_denied():
    _, org1, eh1, _, _, _, _, ats = _setup_ats()
    tok2, org2 = _employer(f"other-{uuid.uuid4().hex[:6]}@example.com", "Other Co")
    eh2 = {"Authorization": f"Bearer {tok2}"}
    when = (datetime.now(timezone.utc) + timedelta(days=2)).isoformat()
    denied = client.post(
        f"/api/v1/employer/orgs/{org1}/ats/{ats['id']}/interviews",
        headers=eh2,
        json={"scheduled_at": when, "interview_type": "onsite"},
    )
    assert denied.status_code == 403
    wrong_org = client.post(
        f"/api/v1/employer/orgs/{org2}/ats/{ats['id']}/interviews",
        headers=eh2,
        json={"scheduled_at": when, "interview_type": "onsite"},
    )
    assert wrong_org.status_code == 404


def test_org_export_and_deletion_role_gating():
    owner_tok, org = _employer(f"own-{uuid.uuid4().hex[:6]}@example.com")
    oh = {"Authorization": f"Bearer {owner_tok}"}
    other_tok, other_org = _employer(f"exp-{uuid.uuid4().hex[:6]}@example.com", "Exporter")
    other_h = {"Authorization": f"Bearer {other_tok}"}

    admin_email = f"admin15-{uuid.uuid4().hex[:8]}@example.com"
    inv = client.post(
        f"/api/v1/employer/orgs/{org}/invites",
        headers=oh,
        json={"email": admin_email, "role": "admin"},
    )
    token = inv.json()["data"]["token"]
    reg = client.post(
        "/api/v1/employer/auth/register",
        json={"email": admin_email, "password": "password1", "company_name": "Admin Co"},
    )
    assert reg.status_code == 200, reg.text
    admin_tok = reg.json()["access_token"]
    client.post(
        f"/api/v1/employer/invites/accept?token={token}",
        headers={"Authorization": f"Bearer {admin_tok}"},
    )
    ah = {"Authorization": f"Bearer {admin_tok}"}

    export = client.get(f"/api/v1/employer/orgs/{org}/export", headers=ah)
    assert export.status_code == 200
    assert export.json()["data"]["organization"]["id"] == org
    assert export.json()["data"]["ats_counts"]["total_applications"] >= 0

    cross = client.get(f"/api/v1/employer/orgs/{org}/export", headers=other_h)
    assert cross.status_code == 403

    del_req = client.post(f"/api/v1/employer/orgs/{org}/deletion-requests", headers=oh)
    assert del_req.status_code == 200
    assert del_req.json()["data"]["status"] == "pending"
    assert "not deleted" in del_req.json()["note"].lower()
    session = TestingSession()
    still = session.get(Organization, uuid.UUID(org))
    assert still is not None
    session.close()

    admin_denied = client.post(
        f"/api/v1/employer/orgs/{org}/deletion-requests",
        headers=ah,
    )
    assert admin_denied.status_code == 403

    pending_again = client.post(f"/api/v1/employer/orgs/{org}/deletion-requests", headers=oh)
    assert pending_again.status_code == 200
    assert "already pending" in pending_again.json()["note"].lower()

    assert client.get(f"/api/v1/employer/orgs/{other_org}/export", headers=oh).status_code == 403
    assert client.get(f"/api/v1/employer/orgs/{other_org}/export", headers=other_h).status_code == 200