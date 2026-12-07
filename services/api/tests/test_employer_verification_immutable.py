"""Employers cannot self-elevate organization verification_status via PATCH."""

from __future__ import annotations

import os
import uuid

os.environ["TYPESENSE_ENABLED"] = "0"
os.environ["HIREASIAN_DISABLE_RATE_LIMIT"] = "1"

from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.db import get_session
from app.main import app
from app.models import Base  # noqa: F401
from app.models.employer import Organization, OrganizationMembership, EmployerUser  # noqa: F401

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


def test_org_patch_ignores_verification_status_self_elevation():
    email = f"verif-{uuid.uuid4().hex[:8]}@example.com"
    r = client.post(
        "/api/v1/employer/auth/register",
        json={
            "email": email,
            "password": "password1",
            "company_name": "Lock Co",
            "first": "A",
            "last": "B",
        },
    )
    assert r.status_code == 200, r.text
    body = r.json()
    token = body["access_token"]
    org = body["organizations"][0]
    assert org["verification_status"] == "unverified"
    org_id = org["id"]

    patched = client.patch(
        f"/api/v1/employer/orgs/{org_id}",
        headers={"Authorization": f"Bearer {token}"},
        json={"verification_status": "verified", "name": "Lock Co"},
    )
    assert patched.status_code == 200, patched.text
    assert patched.json()["data"]["verification_status"] == "unverified"
