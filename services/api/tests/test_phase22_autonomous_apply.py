"""Phase 22 — consent enforcement, queue safety, uncertain outcomes, IDOR, salary honesty."""

from __future__ import annotations

import os
import uuid
from datetime import datetime, timezone
from unittest.mock import patch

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
from app.modules.autonomous_apply.adapters.base import SubmitResult
from app.modules.autonomous_apply.adapters.hireasian import HireAsianInPlatformAdapter
from app.modules.autonomous_apply.consent import TERMS_VERSION
from app.modules.autonomous_apply.policy import evaluate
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


def _cand(email: str, *, plan: str = "yearly") -> tuple[str, dict[str, str]]:
    app.dependency_overrides[get_session] = override_get_session
    r = client.post(
        "/api/v1/auth/register",
        json={"email": email, "password": "password1", "first": "Phase", "last": "TwentyTwo"},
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
    session = TestingSession()
    c = session.scalar(select(Candidate).where(Candidate.email == email.lower()))
    if c is None:
        c = session.scalars(select(Candidate)).first()
    assert c is not None
    c.country = "Pakistan"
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


def _employer_job(**job_overrides) -> tuple[str, str, str]:
    email = f"emp22-{uuid.uuid4().hex[:8]}@acme.example.com"
    r = client.post(
        "/api/v1/employer/auth/register",
        json={"email": email, "password": "password1", "company_name": "Acme Auto 22"},
    )
    assert r.status_code == 200, r.text
    body = r.json()
    token = body["access_token"]
    org_id = body["organizations"][0]["id"]
    os.environ["HIREASIAN_OPS_TOKEN"] = "test-ops-token"
    client.post(
        f"/api/v1/ops/organizations/{org_id}/verify?status_value=verified",
        headers={"X-Ops-Token": "test-ops-token"},
    )
    payload = {
        "title": "Backend Engineer",
        "location": "Singapore",
        "description_text": "Build APIs",
        "employment_type": "full_time",
    }
    payload.update(job_overrides)
    jr = client.post(
        f"/api/v1/employer/orgs/{org_id}/jobs",
        headers={"Authorization": f"Bearer {token}"},
        json=payload,
    )
    assert jr.status_code == 200, jr.text
    job_id = jr.json()["data"]["id"]
    pub = client.post(
        f"/api/v1/employer/orgs/{org_id}/jobs/{job_id}/publish",
        headers={"Authorization": f"Bearer {token}"},
    )
    assert pub.status_code == 200, pub.text
    session = TestingSession()
    job = session.get(Job, uuid.UUID(job_id))
    job.fetched_at = datetime.now(timezone.utc)
    job.is_active = True
    session.commit()
    session.close()
    return token, org_id, job_id


def _grant(headers: dict[str, str], **extra) -> None:
    body = {
        "channels": ["hireasian_inplatform"],
        "work_authorization_instructions": "Authorized only where stated — no inference",
        "answer_generation_authorized": True,
        "enable_autonomous_mode": True,
        "terms_version": TERMS_VERSION,
    }
    body.update(extra)
    ok = client.put("/api/v1/autonomous-apply/consent", headers=headers, json=body)
    assert ok.status_code == 200, ok.text


def _swipe_enqueue(token: str, headers: dict, job_id: str) -> dict:
    session = TestingSession()
    c = session.scalars(select(Candidate)).first()
    device = c.auth_sub
    session.close()
    swipe = client.post(
        "/api/v1/swipes",
        json={"job_id": job_id, "decision": "interested"},
        headers={"X-Device-Id": device, "Authorization": f"Bearer {token}"},
    )
    assert swipe.status_code == 200, swipe.text
    return swipe.json().get("autonomous_apply") or {}


# --- CONSENT -----------------------------------------------------------------


def test_assisted_default_for_new_candidate():
    _clear()
    token, headers = _cand(f"def22-{uuid.uuid4().hex[:6]}@example.com")
    r = client.get("/api/v1/autonomous-apply/consent", headers=headers)
    assert r.status_code == 200
    assert r.json()["application_mode"] == "assisted"
    assert r.json()["data"] is None or r.json()["data"].get("active") is not True


def test_autonomous_requires_explicit_consent():
    _clear()
    token, headers = _cand(f"noc22-{uuid.uuid4().hex[:6]}@example.com")
    bad = client.put(
        "/api/v1/autonomous-apply/preferences",
        headers=headers,
        json={"application_mode": "autonomous"},
    )
    assert bad.status_code == 422


def test_consent_version_and_timestamp_recorded():
    _clear()
    token, headers = _cand(f"ver22-{uuid.uuid4().hex[:6]}@example.com")
    _grant(headers)
    r = client.get("/api/v1/autonomous-apply/consent", headers=headers)
    data = r.json()["data"]
    assert data["active"] is True
    assert data["terms_version"] == TERMS_VERSION
    assert data["granted_at"]


def test_revoke_prevents_new_queue_and_keeps_submitted():
    _clear()
    token, headers = _cand(f"rev22-{uuid.uuid4().hex[:6]}@example.com")
    _grant(headers)
    _, _, job_id = _employer_job()
    auto = _swipe_enqueue(token, headers, job_id)
    assert auto.get("enqueued") is True
    app_id = auto["application_id"]
    proc = client.post(f"/api/v1/autonomous-apply/applications/{app_id}/process", headers=headers)
    assert proc.json()["data"]["status"] == "applied"

    rev = client.post("/api/v1/autonomous-apply/consent/revoke", headers=headers)
    assert rev.status_code == 200

    _, _, job2 = _employer_job()
    auto2 = _swipe_enqueue(token, headers, job2)
    assert auto2.get("enqueued") is not True

    q = client.get("/api/v1/autonomous-apply/queue", headers=headers)
    applied = next(x for x in q.json()["data"] if x["id"] == app_id)
    assert applied["status"] == "applied"
    assert applied["confirmed"] is True


def test_switch_to_assisted_blocks_process():
    _clear()
    token, headers = _cand(f"assist22-{uuid.uuid4().hex[:6]}@example.com")
    _grant(headers)
    _, _, job_id = _employer_job()
    auto = _swipe_enqueue(token, headers, job_id)
    app_id = auto["application_id"]
    client.put(
        "/api/v1/autonomous-apply/preferences",
        headers=headers,
        json={"application_mode": "assisted"},
    )
    proc = client.post(f"/api/v1/autonomous-apply/applications/{app_id}/process", headers=headers)
    assert proc.json()["data"]["ok"] is False


# --- QUEUE / DUPLICATES ------------------------------------------------------


def test_cancel_before_submit_ok_after_submit_blocked():
    _clear()
    token, headers = _cand(f"can22-{uuid.uuid4().hex[:6]}@example.com")
    _grant(headers)
    _, _, job_id = _employer_job()
    auto = _swipe_enqueue(token, headers, job_id)
    app_id = auto["application_id"]
    cancel = client.post(f"/api/v1/autonomous-apply/applications/{app_id}/cancel", headers=headers)
    assert cancel.status_code == 200
    assert cancel.json()["data"]["status"] == "cancelled"

    _, _, job2 = _employer_job()
    auto2 = _swipe_enqueue(token, headers, job2)
    app2 = auto2["application_id"]
    client.post(f"/api/v1/autonomous-apply/applications/{app2}/process", headers=headers)
    blocked = client.post(f"/api/v1/autonomous-apply/applications/{app2}/cancel", headers=headers)
    assert blocked.status_code == 422
    assert "already_submitted" in blocked.json()["detail"] or "not_cancelable" in blocked.json()["detail"]


def test_duplicate_queue_messages_idempotent():
    _clear()
    token, headers = _cand(f"dupq22-{uuid.uuid4().hex[:6]}@example.com")
    _grant(headers)
    _, _, job_id = _employer_job()
    a1 = _swipe_enqueue(token, headers, job_id)
    a2 = _swipe_enqueue(token, headers, job_id)
    assert a1.get("enqueued") is True
    # Second swipe must not create a second autonomous application for same job
    assert a2.get("enqueued") is False or a2.get("application_id") == a1.get("application_id")
    q = client.get("/api/v1/autonomous-apply/queue", headers=headers).json()["data"]
    same_job = [x for x in q if x["job_id"] == job_id]
    assert len(same_job) == 1


def test_double_process_does_not_create_duplicate_ats():
    """Sequential re-process + unique (org, job, candidate) prevent double ATS rows.

    True multi-threaded TestClient races are flaky under SQLite StaticPool; production
    relies on uq_ats_org_job_cand + IntegrityError → duplicate classification.
    """
    _clear()
    token, headers = _cand(f"conc22-{uuid.uuid4().hex[:6]}@example.com")
    _grant(headers)
    _, org_id, job_id = _employer_job()
    auto = _swipe_enqueue(token, headers, job_id)
    app_id = auto["application_id"]
    first = client.post(f"/api/v1/autonomous-apply/applications/{app_id}/process", headers=headers)
    assert first.json()["data"]["status"] == "applied"
    second = client.post(f"/api/v1/autonomous-apply/applications/{app_id}/process", headers=headers)
    # Already applied → skip; must not create a second ATS row
    assert second.json()["data"].get("ok") is False or second.json()["data"].get("status") == "applied"
    session = TestingSession()
    ats = session.scalars(
        select(AtsApplication).where(AtsApplication.organization_id == uuid.UUID(org_id))
    ).all()
    session.close()
    assert len(ats) == 1


# --- JOB VALIDITY / SALARY ---------------------------------------------------


def test_closed_job_not_submitted():
    _clear()
    token, headers = _cand(f"close22-{uuid.uuid4().hex[:6]}@example.com")
    _grant(headers)
    _, _, job_id = _employer_job()
    auto = _swipe_enqueue(token, headers, job_id)
    app_id = auto["application_id"]
    session = TestingSession()
    job = session.get(Job, uuid.UUID(job_id))
    job.is_active = False
    session.commit()
    session.close()
    proc = client.post(f"/api/v1/autonomous-apply/applications/{app_id}/process", headers=headers)
    body = proc.json()["data"]
    assert body["ok"] is False
    assert body.get("status") in ("failed_permanent", "cancelled", "revoked") or body.get("detail")


def test_missing_salary_does_not_satisfy_floor():
    _clear()
    token, headers = _cand(f"sal22-{uuid.uuid4().hex[:6]}@example.com")
    _grant(headers, salary_preferences={"min": 80000})
    _, _, job_id = _employer_job()
    session = TestingSession()
    job = session.get(Job, uuid.UUID(job_id))
    job.salary_min = None
    job.salary_max = None
    c = session.scalars(select(Candidate)).first()
    consent = session.scalars(
        select(AutonomousApplyConsent).where(AutonomousApplyConsent.candidate_id == c.id)
    ).first()
    result = evaluate(session, candidate=c, job=job, consent=consent)
    session.close()
    assert result["eligible"] is False
    assert "salary_unknown_cannot_satisfy_floor" in result["reasons"]


def test_ineligible_provider_blocked():
    _clear()
    token, headers = _cand(f"prov22-{uuid.uuid4().hex[:6]}@example.com")
    _grant(headers, channels=["greenhouse"])
    _, _, job_id = _employer_job()  # employer job → hireasian adapter, not greenhouse channel
    el = client.get(f"/api/v1/autonomous-apply/eligibility/{job_id}", headers=headers)
    assert el.status_code == 200
    assert el.json()["data"]["eligible"] is False


# --- UNCERTAIN OUTCOME -------------------------------------------------------


def test_ambiguous_timeout_becomes_submission_unknown_no_blind_retry():
    _clear()
    token, headers = _cand(f"unk22-{uuid.uuid4().hex[:6]}@example.com")
    _grant(headers)
    _, _, job_id = _employer_job()
    auto = _swipe_enqueue(token, headers, job_id)
    app_id = auto["application_id"]

    ambiguous = SubmitResult(
        ok=False,
        confirmation="unknown",
        error_class="ambiguous_timeout",
        detail="Provider timed out after possible accept",
        evidence={},
    )
    with patch.object(HireAsianInPlatformAdapter, "submit", return_value=ambiguous):
        proc = client.post(
            f"/api/v1/autonomous-apply/applications/{app_id}/process",
            headers=headers,
        )
    assert proc.status_code == 200
    assert proc.json()["data"]["status"] == "submission_unknown"

    retry = client.post(
        f"/api/v1/autonomous-apply/applications/{app_id}/retry",
        headers=headers,
    )
    assert retry.status_code == 422


# --- SECURITY / IDOR ---------------------------------------------------------


def test_candidate_cannot_view_other_queue():
    _clear()
    t1, h1 = _cand(f"a22-{uuid.uuid4().hex[:6]}@example.com")
    t2, h2 = _cand(f"b22-{uuid.uuid4().hex[:6]}@example.com")
    _grant(h1)
    _, _, job_id = _employer_job()
    auto = _swipe_enqueue(t1, h1, job_id)
    assert auto.get("enqueued") is True
    q2 = client.get("/api/v1/autonomous-apply/queue", headers=h2)
    assert q2.status_code == 200
    assert q2.json()["data"] == []


def test_candidate_cannot_alter_other_consent():
    _clear()
    t1, h1 = _cand(f"c1-22-{uuid.uuid4().hex[:6]}@example.com")
    t2, h2 = _cand(f"c2-22-{uuid.uuid4().hex[:6]}@example.com")
    _grant(h1)
    # Candidate 2 revoke should not touch candidate 1
    client.post("/api/v1/autonomous-apply/consent/revoke", headers=h2)
    still = client.get("/api/v1/autonomous-apply/consent", headers=h1)
    assert still.json()["data"]["active"] is True


def test_consent_endpoints_require_auth():
    _clear()
    assert client.get("/api/v1/autonomous-apply/consent").status_code in (401, 403)
    assert client.post("/api/v1/autonomous-apply/consent/revoke").status_code in (401, 403)
    assert client.get("/api/v1/autonomous-apply/queue").status_code in (401, 403)


def test_auth_required_for_autonomous_without_bearer():
    """Swipe may record device interest, but autonomous enqueue needs Bearer JWT."""
    _clear()
    token, headers = _cand(f"nobear22-{uuid.uuid4().hex[:6]}@example.com")
    _grant(headers)
    _, _, job_id = _employer_job()
    session = TestingSession()
    c = session.scalars(select(Candidate)).first()
    assert c is not None
    device = c.auth_sub
    session.close()

    swipe = client.post(
        "/api/v1/swipes",
        json={"job_id": job_id, "decision": "interested"},
        headers={"X-Device-Id": device},
    )
    assert swipe.status_code == 200, swipe.text
    auto = swipe.json().get("autonomous_apply") or {}
    assert auto.get("enqueued") is False
    assert auto.get("reason") == "auth_required_for_autonomous"

    with_bearer = _swipe_enqueue(token, headers, job_id)
    assert with_bearer.get("enqueued") is True


def test_capabilities_do_not_leak_secrets():
    _clear()
    r = client.get("/api/v1/autonomous-apply/capabilities")
    text = r.text
    # Capability docs may mention credential *types*; must not embed live secrets.
    for needle in (
        "GREENHOUSE_JOB_BOARD_API_KEY=",
        "sk-",
        "password1",
        "Bearer ey",
        "BEGIN PRIVATE",
    ):
        assert needle not in text
    for row in r.json()["data"]:
        assert "credential_value" not in row
        assert "api_secret" not in row


def test_corridor_inventory_endpoint():
    _clear()
    os.environ["HIREASIAN_OPS_TOKEN"] = "test-ops-token"
    r = client.get(
        "/api/v1/ops/marketplace/corridor-inventory",
        headers={"X-Ops-Token": "test-ops-token"},
    )
    assert r.status_code == 200, r.text
    data = r.json()["data"]
    assert "active_jobs_total" in data
    assert "corridor_active_jobs" in data
    assert "priority_supply_gaps" in data
    assert "PK" in data["corridor_active_jobs"]


def test_other_user_cannot_touch_my_application():
    """IDOR guard: every application-id route answers 404 to a different signed-in user."""
    _clear()
    token, headers = _cand(f"own22-{uuid.uuid4().hex[:6]}@example.com")
    _grant(headers)
    _, _, job_id = _employer_job()
    app_id = _swipe_enqueue(token, headers, job_id)["application_id"]
    _, intruder = _cand(f"idor22-{uuid.uuid4().hex[:6]}@example.com")
    calls = [
        ("get", f"/api/v1/autonomous-apply/applications/{app_id}", None),
        ("post", f"/api/v1/autonomous-apply/applications/{app_id}/process", None),
        ("post", f"/api/v1/autonomous-apply/applications/{app_id}/retry", None),
        ("post", f"/api/v1/autonomous-apply/applications/{app_id}/cancel", None),
        ("get", f"/api/v1/applications/{app_id}", None),
        ("get", f"/api/v1/applications/{app_id}/interview-status", None),
        ("patch", f"/api/v1/applications/{app_id}", {"status": "withdrawn"}),
    ]
    for method, url, body in calls:
        r = getattr(client, method)(url, headers=intruder, **({"json": body} if body else {}))
        assert r.status_code == 404, (method, url, r.status_code)
    # Owner still sees it, untouched.
    mine = client.get(f"/api/v1/autonomous-apply/applications/{app_id}", headers=headers)
    assert mine.status_code == 200


def test_other_user_cannot_touch_my_notifications_chats_or_screening_answers():
    """IDOR guard for candidate-owned rows outside applications: 404 to another user, owner still works."""
    from app.models.ai_chat import AiConversation
    from app.models.notification import Notification

    _clear()
    _, headers = _cand(f"own29-{uuid.uuid4().hex[:6]}@example.com")
    _, intruder = _cand(f"idor29-{uuid.uuid4().hex[:6]}@example.com")
    me = uuid.UUID(client.get("/api/v1/auth/me", headers=headers).json()["id"])
    s = TestingSession()
    note = Notification(id=uuid.uuid4(), candidate_id=me, kind="test", title="t", body="b")
    chat = AiConversation(id=uuid.uuid4(), candidate_id=me, title="t")
    s.add_all([note, chat])
    s.commit()
    note_id, chat_id = note.id, chat.id
    s.close()
    ans = client.put("/api/v1/candidate/screening-answers", headers=headers,
                     json={"raw_question_label": "Notice period?", "answer_value": "2 weeks"})
    assert ans.status_code == 200, ans.text
    ans = ans.json()["data"]["id"]

    calls = [
        ("post", f"/api/v1/notifications/{note_id}/read"),
        ("get", f"/api/v1/assistant/conversations/{chat_id}"),
        ("delete", f"/api/v1/candidate/screening-answers/{ans}"),
    ]
    got = {url: getattr(client, m)(url, headers=intruder).status_code for m, url in calls}
    assert set(got.values()) == {404}, got
    # Control: the owner gets the same routes.
    own = {url: getattr(client, m)(url, headers=headers).status_code for m, url in calls}
    assert all(200 <= c < 300 for c in own.values()), own
