"""Google/Apple sign-in: Supabase session → OpenJobClaw session, with safe email linking."""

from __future__ import annotations

import os

os.environ.setdefault("TYPESENSE_ENABLED", "0")

from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.api.v1 import auth as auth_mod
from app.auth import hash_password
from app.db import get_session
from app.main import app
from app.models import Base, Candidate
from app.modules.rate_limit import reset_rate_limits

engine = create_engine("sqlite+pysqlite:///:memory:", connect_args={"check_same_thread": False}, poolclass=StaticPool)
Session = sessionmaker(bind=engine, autoflush=False)
Base.metadata.create_all(engine)


def _session():
    s = Session()
    try:
        yield s
    finally:
        s.close()


def test_supabase_sign_in_creates_links_and_refuses_unconfirmed(monkeypatch):
    app.dependency_overrides[get_session] = _session
    reset_rate_limits()
    client = TestClient(app)
    user = {"id": "u-1", "email": "Ana@Example.com", "email_confirmed_at": "2026-01-01",
            "user_metadata": {"full_name": "Ana Lim"}, "app_metadata": {"provider": "google"}}
    monkeypatch.setattr(auth_mod, "_supabase_user", lambda token: user)
    tok = "t" * 40
    try:
        # New account from Google.
        r = client.post("/api/v1/auth/supabase", json={"access_token": tok})
        assert r.status_code == 200, r.text
        body = r.json()
        assert body["candidate"]["email"] == "ana@example.com" and body["access_token"]
        me = client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {body['access_token']}"})
        assert me.status_code == 200 and me.json()["first"] == "Ana"
        # Same Supabase user again → same account.
        r2 = client.post("/api/v1/auth/supabase", json={"access_token": tok})
        assert r2.json()["candidate"]["id"] == body["candidate"]["id"]

        # Existing password account: linked only when the provider confirmed the email.
        with Session() as s:
            s.add(Candidate(auth_sub="pw-1", email="bo@example.com", password_hash=hash_password("x" * 12),
                            first="Bo", last="", profile={}, resume_facts=[], plan=""))
            s.commit()
        user.update(id="u-2", email="bo@example.com", email_confirmed_at=None, confirmed_at=None)
        assert client.post("/api/v1/auth/supabase", json={"access_token": tok}).status_code == 409
        user["email_confirmed_at"] = "2026-01-01"
        r3 = client.post("/api/v1/auth/supabase", json={"access_token": tok})
        assert r3.status_code == 200 and r3.json()["candidate"]["first"] == "Bo"
    finally:
        app.dependency_overrides.pop(get_session, None)
