from fastapi.testclient import TestClient
from sqlalchemy import create_engine, select
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.db import get_session
from app.main import app
from app.models import Application, Base, Candidate, Job, Swipe  # noqa: F401
from app.platform.outbox import Outbox, enqueue_outbox
from app.platform.outbox_poller import publish_pending_outbox

engine = create_engine(
    "sqlite+pysqlite:///:memory:",
    connect_args={"check_same_thread": False},
    poolclass=StaticPool,
)
TestingSession = sessionmaker(bind=engine, autoflush=False, autocommit=False)
Base.metadata.create_all(engine)
Outbox.__table__.create(bind=engine, checkfirst=True)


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
    for model in (Outbox, Application, Candidate, Job, Swipe):
        for row in session.scalars(select(model)).all():
            session.delete(row)
    session.commit()
    session.close()


def test_publish_pending_outbox():
    app.dependency_overrides[get_session] = override_get_session
    _clear()
    session = TestingSession()
    enqueue_outbox(
        session,
        event_type="billing.entitlement_changed",
        aggregate_type="candidate",
        aggregate_id="c1",
        payload={"plan": "yearly"},
    )
    session.commit()
    n = publish_pending_outbox(session)
    assert n == 1
    rows = session.scalars(select(Outbox)).all()
    assert len(rows) == 1
    assert rows[0].status == "published"
    assert rows[0].published_at is not None
    session.close()


def test_ops_outbox_flush_endpoint():
    app.dependency_overrides[get_session] = override_get_session
    _clear()
    session = TestingSession()
    enqueue_outbox(
        session,
        event_type="application.prepared",
        aggregate_type="application",
        aggregate_id="a1",
        payload={"has_package": True},
    )
    session.commit()
    session.close()

    import os

    os.environ["HIREASIAN_OPS_TOKEN"] = "test-ops-token"
    ops = {"X-Ops-Token": "test-ops-token"}
    r = client.post("/api/v1/ops/outbox/flush", headers=ops)
    assert r.status_code == 200
    assert r.json()["published"] == 1

    r2 = client.post("/api/v1/ops/outbox/flush", headers=ops)
    assert r2.status_code == 200
    assert r2.json()["published"] == 0
