import time
import uuid

from fastapi.testclient import TestClient
from sqlalchemy import create_engine, select
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.db import get_session
from app.main import app
from app.models.application import Application  # noqa: F401 — register table
from app.models.job import Base, Job
from app.models.swipe import Swipe  # noqa: F401 — register table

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
    for row in session.scalars(select(Swipe)).all():
        session.delete(row)
    for row in session.scalars(select(Job)).all():
        session.delete(row)
    session.commit()
    session.close()


def _job(external_id: str, title: str) -> uuid.UUID:
    session = TestingSession()
    jid = uuid.uuid4()
    session.add(
        Job(
            id=jid,
            source="greenhouse",
            external_id=external_id,
            title=title,
            company_name="Acme",
            location="SG",
            apply_url="https://example.com",
            description_text=None,
            is_active=True,
            content_hash="c" * 64,
            raw={},
        )
    )
    session.commit()
    session.close()
    return jid


def test_saved_empty():
    app.dependency_overrides[get_session] = override_get_session
    _clear()
    r = client.get("/api/v1/saved", headers={"X-Device-Id": "dev-saved"})
    assert r.status_code == 200
    body = r.json()
    assert body["data"] == []
    assert body["meta"]["count"] == 0


def test_saved_after_swipes_ordering():
    app.dependency_overrides[get_session] = override_get_session
    _clear()
    jid_interested = _job("s1", "Interested Role")
    jid_priority = _job("s2", "Priority Role")
    jid_pass = _job("s3", "Passed Role")

    client.post(
        "/api/v1/swipes",
        json={"job_id": str(jid_interested), "decision": "interested"},
        headers={"X-Device-Id": "dev-order"},
    )
    time.sleep(0.01)
    client.post(
        "/api/v1/swipes",
        json={"job_id": str(jid_priority), "decision": "priority"},
        headers={"X-Device-Id": "dev-order"},
    )
    client.post(
        "/api/v1/swipes",
        json={"job_id": str(jid_pass), "decision": "pass"},
        headers={"X-Device-Id": "dev-order"},
    )

    r = client.get("/api/v1/saved", headers={"X-Device-Id": "dev-order"})
    assert r.status_code == 200
    data = r.json()["data"]
    assert len(data) == 2
    assert data[0]["title"] == "Priority Role"
    assert data[0]["decision"] == "priority"
    assert data[1]["title"] == "Interested Role"
    assert data[1]["decision"] == "interested"
    assert data[0]["fit_score"] is None