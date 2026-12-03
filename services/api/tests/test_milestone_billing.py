"""Milestone 8 — billing_source honesty and store webhook stub."""

from __future__ import annotations

import os

from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool
from fastapi.testclient import TestClient

from app.db import get_session
from app.main import app
from app.models import Base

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


def test_billing_source_none_then_qa():
    _clear()
    reg = client.post(
        "/api/v1/auth/register",
        json={"email": "bill-src@example.com", "password": "password1", "first": "Bill"},
    )
    token = reg.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}
    ent = client.get("/api/v1/entitlements", headers=headers)
    assert ent.json()["data"]["billing_source"] == "none"

    act = client.post("/api/v1/entitlements/plan", json={"plan": "yearly"}, headers=headers)
    assert act.status_code == 200
    assert act.json()["data"]["billing_source"] == "qa"


def test_store_billing_webhook_rejected_without_allow(monkeypatch):
    _clear()
    monkeypatch.delenv("HIREASIAN_ALLOW_STORE_BILLING_WEBHOOK", raising=False)
    r = client.post(
        "/api/v1/webhooks/billing/store",
        json={"event": "purchase"},
        headers={"X-Store-Signature": "anything"},
    )
    assert r.status_code == 403


def test_store_billing_webhook_rejected_without_signature(monkeypatch):
    _clear()
    monkeypatch.setenv("HIREASIAN_ALLOW_STORE_BILLING_WEBHOOK", "1")
    monkeypatch.setenv("HIREASIAN_STORE_WEBHOOK_SECRET", "sig-test")
    r = client.post("/api/v1/webhooks/billing/store", json={"event": "purchase"})
    assert r.status_code == 401

    bad = client.post(
        "/api/v1/webhooks/billing/store",
        json={"event": "purchase"},
        headers={"X-Store-Signature": "wrong"},
    )
    assert bad.status_code == 401


def test_store_billing_webhook_stub_accepts_with_signature(monkeypatch):
    _clear()
    monkeypatch.setenv("HIREASIAN_ALLOW_STORE_BILLING_WEBHOOK", "1")
    monkeypatch.setenv("HIREASIAN_STORE_WEBHOOK_SECRET", "sig-test")
    ok = client.post(
        "/api/v1/webhooks/billing/store",
        json={"event": "renewal", "product_id": "yearly"},
        headers={"X-Store-Signature": "sig-test"},
    )
    assert ok.status_code == 200
    assert ok.json()["status"] == "rejected"