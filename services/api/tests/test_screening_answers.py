"""Screening-answer cache + autofill context — isolation & honesty."""

from __future__ import annotations

import uuid

from fastapi.testclient import TestClient
from sqlalchemy import create_engine, select
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.db import get_session
from app.main import app
from app.models import Base, Candidate, Job  # noqa: F401
from app.models.screening_answer import CandidateScreeningAnswer  # noqa: F401
from app.modules.screening_answers.normalize import (
    NORMALIZE_SHARED_VECTORS,
    normalize_screening_question,
    screening_question_hash,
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


def _clear():
    session = TestingSession()
    for table in reversed(Base.metadata.sorted_tables):
        session.execute(table.delete())
    session.commit()
    session.close()


def _register(email: str, first: str = "Ada") -> tuple[str, dict[str, str]]:
    reg = client.post(
        "/api/v1/auth/register",
        json={"email": email, "password": "password1", "first": first},
    )
    assert reg.status_code == 200, reg.text
    token = reg.json()["access_token"]
    return token, {"Authorization": f"Bearer {token}"}


def test_normalize_shared_vectors_match_mobile_contract():
    for raw, expected in NORMALIZE_SHARED_VECTORS:
        assert normalize_screening_question(raw) == expected


def test_upsert_dedupes_phone_variants_and_lists():
    app.dependency_overrides[get_session] = override_get_session
    _clear()
    _, headers = _register("screen-a@example.com")

    first = client.put(
        "/api/v1/candidate/screening-answers",
        headers=headers,
        json={
            "raw_question_label": "Phone number *",
            "answer_value": "+1 555 0100",
            "answer_type": "text",
        },
    )
    assert first.status_code == 200, first.text
    id1 = first.json()["data"]["id"]

    second = client.put(
        "/api/v1/candidate/screening-answers",
        headers=headers,
        json={
            "raw_question_label": "phone number:",
            "answer_value": "+1 555 0199",
            "answer_type": "text",
        },
    )
    assert second.status_code == 200, second.text
    assert second.json()["data"]["id"] == id1
    assert second.json()["data"]["answer_value"] == "+1 555 0199"
    assert (
        second.json()["data"]["normalized_question_hash"]
        == screening_question_hash("Phone number *")[1]
    )

    listed = client.get("/api/v1/candidate/screening-answers", headers=headers)
    assert listed.status_code == 200
    assert len(listed.json()["data"]) == 1


def test_cross_user_isolation_read_write_delete():
    app.dependency_overrides[get_session] = override_get_session
    _clear()
    _, headers_a = _register("iso-a@example.com", first="A")
    _, headers_b = _register("iso-b@example.com", first="B")

    created = client.put(
        "/api/v1/candidate/screening-answers",
        headers=headers_a,
        json={
            "raw_question_label": "Notice period",
            "answer_value": "2 weeks",
            "answer_type": "text",
        },
    )
    assert created.status_code == 200
    answer_id = created.json()["data"]["id"]

    listed_b = client.get("/api/v1/candidate/screening-answers", headers=headers_b)
    assert listed_b.status_code == 200
    assert listed_b.json()["data"] == []

    overwrite = client.put(
        "/api/v1/candidate/screening-answers",
        headers=headers_b,
        json={
            "raw_question_label": "Notice period",
            "answer_value": "hacked",
            "answer_type": "text",
        },
    )
    assert overwrite.status_code == 200
    assert overwrite.json()["data"]["id"] != answer_id

    deleted = client.delete(
        f"/api/v1/candidate/screening-answers/{answer_id}",
        headers=headers_b,
    )
    assert deleted.status_code == 404

    still = client.get("/api/v1/candidate/screening-answers", headers=headers_a)
    assert len(still.json()["data"]) == 1
    assert still.json()["data"][0]["answer_value"] == "2 weeks"

    ok = client.delete(
        f"/api/v1/candidate/screening-answers/{answer_id}",
        headers=headers_a,
    )
    assert ok.status_code == 200
    assert client.get("/api/v1/candidate/screening-answers", headers=headers_a).json()["data"] == []


def test_autofill_context_nulls_unanswered_rtw_and_scoped_answers():
    app.dependency_overrides[get_session] = override_get_session
    _clear()
    _, headers = _register("autofill@example.com")

    session = TestingSession()
    cand = session.scalars(select(Candidate)).first()
    assert cand is not None
    job = Job(
        id=uuid.uuid4(),
        source="test",
        external_id=f"af-{uuid.uuid4().hex[:8]}",
        title="PM",
        company_name="Northstar",
        location="Remote",
        apply_url="https://example.com/apply",
        is_active=True,
        content_hash=f"hash-{uuid.uuid4().hex}",
    )
    session.add(job)
    session.commit()
    job_id = str(job.id)
    session.close()

    client.put(
        "/api/v1/candidate/screening-answers",
        headers=headers,
        json={
            "raw_question_label": "Preferred start date",
            "answer_value": "Immediately",
            "answer_type": "text",
        },
    )

    ctx = client.get(
        f"/api/v1/candidate/applications/autofill-context/{job_id}",
        headers=headers,
    )
    assert ctx.status_code == 200, ctx.text
    data = ctx.json()["data"]
    facts = data["verified_facts"]
    assert facts["email"] is not None
    assert facts["work_authorization"] is None
    assert facts["visa_sponsorship_needed"] is None
    assert facts["salary_expectation"] is None
    assert len(data["screening_answers"]) == 1
    assert data["screening_answers"][0]["answer_value"] == "Immediately"
    assert data["tailored_resume"] is None
