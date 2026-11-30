import uuid

from fastapi.testclient import TestClient
from sqlalchemy import create_engine, select
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.db import get_session
from app.main import app
from app.models.job import Base, Job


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


def _seed():
    session = TestingSession()
    for row in session.scalars(select(Job)).all():
        session.delete(row)
    session.add(
        Job(
            id=uuid.uuid4(),
            source="greenhouse",
            external_id="1",
            title="Engineer",
            company_name="Acme",
            location="Singapore",
            apply_url="https://example.com/1",
            description_text="Build",
            is_active=True,
            content_hash="a" * 64,
            raw={},
        )
    )
    session.add(
        Job(
            id=uuid.uuid4(),
            source="greenhouse",
            external_id="2",
            title="Closed Role",
            company_name="Acme",
            location="KL",
            apply_url="https://example.com/2",
            description_text="Gone",
            is_active=False,
            content_hash="b" * 64,
            raw={},
        )
    )
    session.commit()
    session.close()


def test_list_jobs_active_only():
    app.dependency_overrides[get_session] = override_get_session
    _seed()
    r = client.get("/api/v1/jobs")
    assert r.status_code == 200
    body = r.json()
    assert body["meta"]["count"] == 1
    assert len(body["data"]) == 1
    assert body["data"][0]["title"] == "Engineer"
    assert body["data"][0]["fit_score"] is None
    assert "source" in body["data"][0]


def test_list_jobs_empty():
    app.dependency_overrides[get_session] = override_get_session
    session = TestingSession()
    for row in session.scalars(select(Job)).all():
        session.delete(row)
    session.commit()
    session.close()
    r = client.get("/api/v1/jobs")
    assert r.status_code == 200
    assert r.json() == {"data": [], "meta": {"count": 0}}
