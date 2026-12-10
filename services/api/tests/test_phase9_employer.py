"""Phase 9 — security, dashboard, invites, reopen, privacy, integrations."""

from __future__ import annotations

import os
import uuid
from datetime import datetime, timedelta, timezone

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
from app.models.ats import AtsApplication  # noqa: F401
from app.models.employer import (  # noqa: F401
    EmployerUser,
    Organization,
    OrganizationInvite,
    OrganizationMembership,
)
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
OPS = {"X-Ops-Token": "test-ops-token"}


def _clear():
    session = TestingSession()
    for table in reversed(Base.metadata.sorted_tables):
        session.execute(table.delete())
    session.commit()
    session.close()


def _register(email: str, company: str = "Acme"):
    app.dependency_overrides[get_session] = override_get_session
    r = client.post(
        "/api/v1/employer/auth/register",
        json={"email": email, "password": "password1", "company_name": company},
    )
    assert r.status_code == 200, r.text
    body = r.json()
    return body["access_token"], body["organizations"][0]["id"]


def _cand(email: str):
    r = client.post(
        "/api/v1/auth/register",
        json={"email": email, "password": "password1", "first": "C"},
    )
    assert r.status_code == 200, r.text
    return r.json()["access_token"]


def test_ops_requires_token():
    _clear()
    assert client.get("/api/v1/ops/stack").status_code == 401
    assert client.get("/api/v1/ops/stack", headers=OPS).status_code == 200
    assert client.get("/api/v1/ops/ai/usage").status_code == 401
    assert client.get("/api/v1/ops/ai/usage", headers=OPS).status_code == 200


def test_ops_verify_org():
    _clear()
    token, org_id = _register("opsverify@acme.example.com")
    r = client.post(
        f"/api/v1/ops/organizations/{org_id}/verify?status_value=verified",
        headers=OPS,
    )
    assert r.status_code == 200
    assert r.json()["verification_status"] == "verified"
    me = client.get(
        f"/api/v1/employer/orgs/{org_id}",
        headers={"Authorization": f"Bearer {token}"},
    )
    assert me.json()["data"]["verification_status"] == "verified"


def test_invite_revoke_expire_reuse():
    _clear()
    owner, org_id = _register("owner9@acme.example.com")
    h = {"Authorization": f"Bearer {owner}"}
    inv = client.post(
        f"/api/v1/employer/orgs/{org_id}/invites",
        headers=h,
        json={"email": "join@acme.example.com", "role": "recruiter"},
    )
    assert inv.status_code == 200
    assert inv.json()["data"]["email_delivery"]["status"] == "blocked"
    invite_id = inv.json()["data"]["id"]
    token = inv.json()["data"]["token"]

    rev = client.post(
        f"/api/v1/employer/orgs/{org_id}/invites/{invite_id}/revoke",
        headers=h,
    )
    assert rev.status_code == 200

    reg = client.post(
        "/api/v1/employer/auth/register",
        json={
            "email": "join@acme.example.com",
            "password": "password1",
            "company_name": "Other",
        },
    )
    join_tok = reg.json()["access_token"]
    denied = client.post(
        f"/api/v1/employer/invites/accept?token={token}",
        headers={"Authorization": f"Bearer {join_tok}"},
    )
    assert denied.status_code == 404

    # Expired invite
    inv2 = client.post(
        f"/api/v1/employer/orgs/{org_id}/invites",
        headers=h,
        json={"email": "late@acme.example.com", "role": "readonly"},
    )
    invite2 = inv2.json()["data"]
    session = TestingSession()
    row = session.get(OrganizationInvite, uuid.UUID(invite2["id"]))
    row.expires_at = datetime.now(timezone.utc) - timedelta(days=1)
    session.commit()
    session.close()
    reg2 = client.post(
        "/api/v1/employer/auth/register",
        json={
            "email": "late@acme.example.com",
            "password": "password1",
            "company_name": "Late Co",
        },
    )
    expired = client.post(
        f"/api/v1/employer/invites/accept?token={invite2['token']}",
        headers={"Authorization": f"Bearer {reg2.json()['access_token']}"},
    )
    assert expired.status_code == 410


def test_reopen_and_dashboard():
    _clear()
    token, org_id = _register("dash@acme.example.com")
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
    client.post(f"/api/v1/employer/orgs/{org_id}/jobs/{job['id']}/pause", headers=h)
    reopened = client.post(
        f"/api/v1/employer/orgs/{org_id}/jobs/{job['id']}/reopen",
        headers=h,
    )
    assert reopened.status_code == 200
    assert reopened.json()["data"]["posting_status"] == "published"

    dash = client.get(f"/api/v1/employer/orgs/{org_id}/dashboard", headers=h)
    assert dash.status_code == 200
    body = dash.json()["data"]
    assert body["jobs"]["total"] >= 1
    assert "applicants" in body
    assert "recent_activity" in body


def test_cross_org_ats_and_resume_privacy():
    _clear()
    t1, org1 = _register("a9@one.example.com", "One")
    t2, org2 = _register("b9@two.example.com", "Two")
    client.post(f"/api/v1/ops/organizations/{org1}/verify?status_value=verified", headers=OPS)
    h1 = {"Authorization": f"Bearer {t1}"}
    h2 = {"Authorization": f"Bearer {t2}"}
    job = client.post(
        f"/api/v1/employer/orgs/{org1}/jobs",
        headers=h1,
        json={"title": "PM", "description_text": "Ship"},
    ).json()["data"]
    client.post(f"/api/v1/employer/orgs/{org1}/jobs/{job['id']}/publish", headers=h1)
    cand = _cand("priv@example.com")
    apply = client.post(
        f"/api/v1/employer/apply/{job['id']}",
        headers={"Authorization": f"Bearer {cand}"},
    )
    ats_id = apply.json()["data"]["id"]

    # Other org cannot read
    assert (
        client.get(
            f"/api/v1/employer/orgs/{org1}/ats/{ats_id}",
            headers=h2,
        ).status_code
        == 403
    )
    assert (
        client.get(
            f"/api/v1/employer/orgs/{org2}/ats/{ats_id}",
            headers=h2,
        ).status_code
        == 404
    )

    # Resume locked unless share_resume_on_apply
    session = TestingSession()
    row = session.get(AtsApplication, uuid.UUID(ats_id))
    unlocked = row.resume_unlocked
    session.close()
    preview = client.get(
        f"/api/v1/employer/orgs/{org1}/ats/{ats_id}/resume",
        headers=h1,
    )
    if unlocked:
        assert preview.status_code == 200
        assert "email" in preview.json()["data"]["candidate"]
    else:
        assert preview.status_code == 403


def test_stage_alias_reviewing_and_readonly():
    _clear()
    owner, org_id = _register("rw@acme.example.com")
    oh = {"Authorization": f"Bearer {owner}"}
    client.post(f"/api/v1/ops/organizations/{org_id}/verify?status_value=verified", headers=OPS)
    inv = client.post(
        f"/api/v1/employer/orgs/{org_id}/invites",
        headers=oh,
        json={"email": "ro@acme.example.com", "role": "readonly"},
    )
    tok = inv.json()["data"]["token"]
    reg = client.post(
        "/api/v1/employer/auth/register",
        json={"email": "ro@acme.example.com", "password": "password1", "company_name": "Reader Co"},
    )
    assert reg.status_code == 200, reg.text
    reader_token = reg.json()["access_token"]
    client.post(
        f"/api/v1/employer/invites/accept?token={tok}",
        headers={"Authorization": f"Bearer {reader_token}"},
    )
    job = client.post(
        f"/api/v1/employer/orgs/{org_id}/jobs",
        headers=oh,
        json={"title": "Ops", "description_text": "Run"},
    ).json()["data"]
    client.post(f"/api/v1/employer/orgs/{org_id}/jobs/{job['id']}/publish", headers=oh)
    cand = _cand("stage@example.com")
    ats = client.post(
        f"/api/v1/employer/apply/{job['id']}",
        headers={"Authorization": f"Bearer {cand}"},
    ).json()["data"]
    stage = client.patch(
        f"/api/v1/employer/orgs/{org_id}/ats/{ats['id']}/stage",
        headers=oh,
        json={"stage": "reviewing"},
    )
    assert stage.status_code == 200
    assert stage.json()["data"]["stage"] == "under_review"

    denied = client.patch(
        f"/api/v1/employer/orgs/{org_id}/ats/{ats['id']}/stage",
        headers={"Authorization": f"Bearer {reader_token}"},
        json={"stage": "shortlisted"},
    )
    assert denied.status_code == 403


def test_integrations_status_blocked_without_keys(monkeypatch):
    _clear()
    monkeypatch.delenv("RESEND_API_KEY", raising=False)
    monkeypatch.delenv("OPENAI_API_KEY", raising=False)
    monkeypatch.delenv("AI_PROVIDER_API_KEY", raising=False)
    monkeypatch.delenv("GROQ_API_KEY", raising=False)
    monkeypatch.delenv("AI_PROVIDER", raising=False)
    token, _ = _register("int@acme.example.com")
    r = client.get(
        "/api/v1/employer/integrations/status",
        headers={"Authorization": f"Bearer {token}"},
    )
    assert r.status_code == 200
    assert r.json()["data"]["email"]["status"] == "blocked"
    assert r.json()["data"]["llm"]["status"] == "blocked"


def test_talent_contact_hidden_and_analytics_denominator():
    _clear()
    token, org_id = _register("tal9@acme.example.com")
    h = {"Authorization": f"Bearer {token}"}
    cand = _cand("disc9@example.com")
    client.patch(
        "/api/v1/employer/candidate/privacy",
        headers={"Authorization": f"Bearer {cand}"},
        json={"discoverable_to_employers": True},
    )
    r = client.get(f"/api/v1/employer/orgs/{org_id}/talent", headers=h)
    assert r.status_code == 200
    assert r.json()["meta"]["contact_hidden"] is True
    assert r.json()["meta"]["search_backend"] == "postgres_scan"
    assert "email" not in r.json()["data"][0]

    analytics = client.get(f"/api/v1/employer/orgs/{org_id}/analytics", headers=h)
    rates = analytics.json()["data"]["rates"]
    assert rates["denominator"] == "total_applications_in_scope"
    assert rates["reporting_window"] == "all_time"
    assert rates["hire_rate"] is None  # no apps yet


def test_other_org_cannot_reach_my_applicants_or_jobs_via_its_own_org_path():
    """Org B uses its own org id in the path with org A's job/applicant ids: never a 2xx."""
    _clear()
    t1, org1 = _register("a10@one.example.com", "One")
    t2, org2 = _register("b10@two.example.com", "Two")
    client.post(f"/api/v1/ops/organizations/{org1}/verify?status_value=verified", headers=OPS)
    client.post(f"/api/v1/ops/organizations/{org2}/verify?status_value=verified", headers=OPS)
    h1 = {"Authorization": f"Bearer {t1}"}
    h2 = {"Authorization": f"Bearer {t2}"}
    job = client.post(f"/api/v1/employer/orgs/{org1}/jobs", headers=h1, json={"title": "PM", "description_text": "Ship"}).json()["data"]
    client.post(f"/api/v1/employer/orgs/{org1}/jobs/{job['id']}/publish", headers=h1)
    cand = _cand("idor10@example.com")
    ats = client.post(f"/api/v1/employer/apply/{job['id']}", headers={"Authorization": f"Bearer {cand}"}).json()["data"]["id"]

    base = f"/api/v1/employer/orgs/{org2}"
    calls = [
        ("get", f"{base}/ats/{ats}", None),
        ("get", f"{base}/ats/{ats}/resume", None),
        ("patch", f"{base}/ats/{ats}/stage", {"stage": "reviewing"}),
        ("post", f"{base}/ats/{ats}/notes", {"text": "x"}),
        ("post", f"{base}/ats/{ats}/tags", {"tags": ["x"]}),
        ("get", f"{base}/ats/{ats}/interviews", None),
        ("get", f"{base}/jobs/{job['id']}/applicants", None),
        ("patch", f"{base}/jobs/{job['id']}", {"title": "Hijacked"}),
        ("post", f"{base}/jobs/{job['id']}/close", None),
    ]
    got = {path.replace(base, ""): getattr(client, m)(path, headers=h2, **({"json": body} if body else {})).status_code for m, path, body in calls}
    assert all(code in (403, 404) for code in got.values()), got
    # Control: the same bodies succeed for the owning org, so the 403/404s above are ownership, not validation.
    own = f"/api/v1/employer/orgs/{org1}"
    ok = {p: getattr(client, m)(p.replace(base, own), headers=h1, **({"json": b} if b else {})).status_code for m, p, b in calls[:6]}
    assert all(200 <= c < 300 for c in ok.values()), ok
