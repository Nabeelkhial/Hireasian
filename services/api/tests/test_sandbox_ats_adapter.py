"""Milestone 5 — sandbox ATS adapter (no HTTP)."""

from __future__ import annotations

import uuid
from types import SimpleNamespace

import pytest

from app.modules.autonomous_apply.adapters.sandbox_ats import (
    SandboxAtsAdapter,
    sandbox_submission_store,
)


class _FakeSession:
    def __init__(self, job):
        self._job = job

    def get(self, _model, job_id):
        if job_id == self._job.id:
            return self._job
        return None


@pytest.fixture(autouse=True)
def _clear_sandbox_store():
    sandbox_submission_store().clear()
    yield
    sandbox_submission_store().clear()


def test_sandbox_adapter_supports_sandbox_source():
    adapter = SandboxAtsAdapter()
    job = SimpleNamespace(source="sandbox", external_id="job-1", tags=[], id=uuid.uuid4())
    assert adapter.supports(job) is True
    assert adapter.supports(SimpleNamespace(source="greenhouse", tags=[])) is False


def test_sandbox_submit_records_faux_provider_id():
    adapter = SandboxAtsAdapter()
    job_id = uuid.uuid4()
    job = SimpleNamespace(source="sandbox", external_id="job-1", tags=[], id=job_id)
    app = SimpleNamespace(job_id=job_id)
    session = _FakeSession(job)
    result = adapter.submit(
        app,
        {"answers": {"work_auth": "yes"}, "resume_text_hash": "abc123"},
        session,
    )
    assert result.ok is True
    assert result.confirmation == "accepted"
    evidence = result.evidence
    assert evidence["provider"] == "sandbox"
    assert evidence["provider_application_id"].startswith("sbx_app_")
    assert evidence["adapter_id"] == "sandbox_ats"
    store = sandbox_submission_store()
    assert evidence["provider_application_id"] in store


def test_sandbox_listed_in_capabilities():
    from fastapi.testclient import TestClient

    from app.main import app

    client = TestClient(app)
    r = client.get("/api/v1/autonomous-apply/capabilities")
    assert r.status_code == 200
    ids = {row["adapter_id"] for row in r.json()["data"]}
    assert "sandbox_ats" in ids