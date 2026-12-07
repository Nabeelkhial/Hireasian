"""Suggestion mutes + token diffs + preview hardening (candidate-only)."""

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
from app.models import Base, Job  # noqa: F401
from app.models.suggestion_mute import SuggestionMute  # noqa: F401
from app.modules.job_resume_tailoring.diff import diff_tokens, tokenize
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


def _cand(email: str) -> dict[str, str]:
    app.dependency_overrides[get_session] = override_get_session
    r = client.post(
        "/api/v1/auth/register",
        json={"email": email, "password": "password1", "first": "Mu", "last": "Ter"},
    )
    assert r.status_code == 200, r.text
    return {"Authorization": f"Bearer {r.json()['access_token']}"}


def _seed_job() -> uuid.UUID:
    session = TestingSession()
    jid = uuid.uuid4()
    session.add(
        Job(
            id=jid,
            source="test",
            external_id=str(uuid.uuid4())[:12],
            title="Backend Engineer",
            company_name="Acme",
            location="Singapore",
            apply_url="https://example.com/apply",
            description_text=(
                "Requirements\n- Python\n- FastAPI\nNice to have\n- Kubernetes\n"
                "Responsibilities\n- Build APIs"
            ),
            skills=["Python", "FastAPI"],
            preferred_skills=["Kubernetes"],
            is_active=True,
            content_hash=str(uuid.uuid4()).replace("-", "") + "0" * 16,
            raw={},
        )
    )
    session.commit()
    session.close()
    return jid


def _facts() -> list[dict]:
    return [
        {
            "kind": "summary",
            "value": "Backend engineer with Python and FastAPI.",
            "source": "user",
            "confirmed": True,
        },
        {"kind": "skill", "value": "Python", "source": "user", "confirmed": True},
        {"kind": "skill", "value": "FastAPI", "source": "user", "confirmed": True},
        {"kind": "skill", "value": "Docker", "source": "user", "confirmed": True},
        {
            "kind": "role",
            "value": "Backend Engineer — Acme · 2020–2024",
            "source": "user",
            "confirmed": True,
        },
        {
            "kind": "experience",
            "value": "Shipped APIs with Python for internal tools",
            "source": "user",
            "confirmed": True,
        },
    ]


def _setup(prefix: str):
    _clear()
    headers = _cand(f"{prefix}-{uuid.uuid4().hex[:8]}@example.com")
    jid = _seed_job()
    r = client.put("/api/v1/resumes/facts", headers=headers, json={"facts": _facts()})
    assert r.status_code == 200, r.text
    return headers, jid


# --- diff unit tests ---------------------------------------------------------


def test_tokenize_keeps_whitespace_words_and_punct():
    assert tokenize("Built it's x-ray, fast.") == [
        "Built", " ", "it's", " ", "x-ray", ",", " ", "fast", ".",
    ]
    assert tokenize("") == []
    assert tokenize(None) == []  # type: ignore[arg-type]


def test_diff_empty_both():
    assert diff_tokens("", "") == []
    assert diff_tokens(None, None) == []  # type: ignore[arg-type]


def test_diff_equal():
    assert diff_tokens("Used Python", "Used Python") == [{"op": "equal", "text": "Used Python"}]


def test_diff_insert_and_delete_only():
    assert diff_tokens("", "new text") == [{"op": "insert", "text": "new text"}]
    assert diff_tokens("old text", "") == [{"op": "delete", "text": "old text"}]


def test_diff_replace_merges_adjacent_ops():
    d = diff_tokens("Used Python daily", "Used Python and FastAPI daily")
    assert "".join(t["text"] for t in d if t["op"] != "insert") == "Used Python daily"
    assert "".join(t["text"] for t in d if t["op"] != "delete") == "Used Python and FastAPI daily"
    # No two neighbours share an op
    assert all(a["op"] != b["op"] for a, b in zip(d, d[1:]))
    assert any(t["op"] == "insert" and "FastAPI" in t["text"] for t in d)


# --- tailor mute + diff ------------------------------------------------------


def _draft(headers, jid) -> dict:
    r = client.post(f"/api/v1/jobs/{jid}/resume-versions", headers=headers, json={})
    assert r.status_code == 200, r.text
    return r.json()["data"]


def test_tailor_mute_survives_and_version_has_diff_tokens():
    headers, jid = _setup("mute-tailor")
    draft = _draft(headers, jid)
    vid = draft["version_id"]
    pending = draft["pending_suggestions"]
    assert pending, "expected suggestions"
    for s in draft["suggestions"]:
        assert isinstance(s["diff_tokens"], list)
        assert s["muted"] is False
    assert draft["counts"] == {"pending": len(pending), "decided": 0, "muted": 0}

    sid = pending[0]["suggestion_id"]
    url = f"/api/v1/jobs/{jid}/resume-versions/{vid}/suggestions/{sid}/mute"
    r = client.post(url, headers=headers)
    assert r.status_code == 200, r.text
    data = r.json()["data"]
    assert sid not in [s["suggestion_id"] for s in data["pending_suggestions"]]
    assert sid in [s["suggestion_id"] for s in data["muted_suggestions"]]
    assert data["counts"]["muted"] == 1
    assert next(s for s in data["suggestions"] if s["suggestion_id"] == sid)["muted"] is True

    # Idempotent
    assert client.post(url, headers=headers).status_code == 200

    # Survives reload and the list endpoint
    got = client.get(f"/api/v1/jobs/{jid}/resume-versions/{vid}", headers=headers).json()["data"]
    assert got["counts"]["muted"] == 1
    lst = client.get(f"/api/v1/jobs/{jid}/resume-versions", headers=headers).json()["data"]
    assert lst[0]["counts"]["muted"] == 1

    # Unmute restores
    r = client.delete(url, headers=headers)
    assert r.status_code == 200, r.text
    assert r.json()["data"]["counts"]["muted"] == 0


def test_tailor_mute_validation_and_final_diff():
    headers, jid = _setup("mute-validate")
    draft = _draft(headers, jid)
    vid = draft["version_id"]
    base = f"/api/v1/jobs/{jid}/resume-versions/{vid}/suggestions"

    assert client.post(f"{base}/nope/mute", headers=headers).status_code == 422

    decidable = next(
        (s for s in draft["pending_suggestions"] if not s.get("requires_input")), None
    )
    assert decidable is not None
    sid = decidable["suggestion_id"]
    acc = client.post(f"{base}/{sid}/decision", headers=headers, json={"decision": "accept"})
    assert acc.status_code == 200, acc.text
    decided = next(s for s in acc.json()["data"]["suggestions"] if s["suggestion_id"] == sid)
    assert "final_diff_tokens" in decided
    assert client.post(f"{base}/{sid}/mute", headers=headers).status_code == 409

    # Other candidate cannot mute
    other = _cand(f"other-{uuid.uuid4().hex[:8]}@example.com")
    assert client.post(f"{base}/{sid}/mute", headers=other).status_code == 404


# --- RI skill mute -----------------------------------------------------------


def test_mute_ri_skill_does_not_change_snapshot_identity():
    headers, _ = _setup("mute-ri")
    base = client.get("/api/v1/me/resume-intelligence/v2", headers=headers).json()["data"]
    items = base["items_needing_review"]
    if not items:
        skills = base.get("skills") or {}
        sid = None
        for bucket in skills.values():
            if isinstance(bucket, list):
                for it in bucket:
                    if isinstance(it, dict) and it.get("skill_id"):
                        sid = it["skill_id"]
                        break
            if sid:
                break
        assert sid, "expected at least one skill id in snapshot"
    else:
        sid = items[0]["skill_id"]

    assert client.post(
        "/api/v1/me/resume-intelligence/v2/items/not-a-skill/mute", headers=headers
    ).status_code == 422

    r = client.post(f"/api/v1/me/resume-intelligence/v2/items/{sid}/mute", headers=headers)
    assert r.status_code == 200, r.text
    after = client.get("/api/v1/me/resume-intelligence/v2", headers=headers).json()["data"]

    # Same snapshot row: mutes are display-only
    assert after["snapshot_id"] == base["snapshot_id"]
    assert after["skill_reviews"] == base["skill_reviews"]
    assert sid not in [i["skill_id"] for i in after["items_needing_review"]]
    assert len(after["items_needing_review"]) + len(after["muted_items"]) == len(items)
    if items:
        assert sid in [i["skill_id"] for i in after["muted_items"]]

    snaps = client.get("/api/v1/me/resume-intelligence/v2/snapshots", headers=headers).json()
    assert snaps["count"] == 1

    r = client.delete(f"/api/v1/me/resume-intelligence/v2/items/{sid}/mute", headers=headers)
    assert r.status_code == 200
    restored = client.get("/api/v1/me/resume-intelligence/v2", headers=headers).json()["data"]
    assert restored["muted_items"] == []
    assert len(restored["items_needing_review"]) == len(items)


def test_muted_items_persist_on_analyze_response():
    """POST /v2/analyze must keep muted_items and not resurface muted skill ids."""
    headers, _ = _setup("mute-analyze")
    base = client.get("/api/v1/me/resume-intelligence/v2", headers=headers).json()["data"]
    items = list(base.get("items_needing_review") or [])
    sid = None
    if items:
        sid = items[0]["skill_id"]
    else:
        for bucket in (base.get("skills") or {}).values():
            if isinstance(bucket, list):
                for it in bucket:
                    if isinstance(it, dict) and it.get("skill_id"):
                        sid = it["skill_id"]
                        break
            if sid:
                break
    assert sid, "expected a skill_id to mute"

    assert client.post(
        f"/api/v1/me/resume-intelligence/v2/items/{sid}/mute", headers=headers
    ).status_code == 200

    analyzed = client.post(
        "/api/v1/me/resume-intelligence/v2/analyze", headers=headers
    )
    assert analyzed.status_code == 200, analyzed.text
    data = analyzed.json()["data"]
    assert "muted_items" in data
    assert sid not in [i.get("skill_id") for i in data.get("items_needing_review") or []]
    muted_ids = [i.get("skill_id") for i in data.get("muted_items") or []]
    # When the muted skill was in items_needing_review, it must appear in muted_items.
    if items:
        assert sid in muted_ids
    quality = client.get("/api/v1/me/resume-intelligence/v2/quality", headers=headers)
    assert quality.status_code == 200
    qdata = quality.json()["data"]
    assert sid not in [i.get("skill_id") for i in qdata.get("items_needing_review") or []]


# --- JSRI improvement mute ---------------------------------------------------


def test_mute_jsri_improvement():
    headers, jid = _setup("mute-jsri")
    base = client.get(f"/api/v1/jobs/{jid}/resume-analysis/v2", headers=headers).json()["data"]
    imps = base["improvements"]
    assert base["improvement_muted_ids"] == []
    assert client.post(
        f"/api/v1/jobs/{jid}/resume-analysis/v2/improvements/nope/mute", headers=headers
    ).status_code == 422
    if not imps:
        return
    iid = imps[0]["improvement_id"]
    url = f"/api/v1/jobs/{jid}/resume-analysis/v2/improvements/{iid}/mute"
    r = client.post(url, headers=headers)
    assert r.status_code == 200, r.text
    d = r.json()["data"]
    assert d["improvement_muted_ids"] == [iid]
    assert d["snapshot_id"] == base["snapshot_id"]
    assert next(i for i in d["improvements"] if i["improvement_id"] == iid)["muted"] is True

    assert client.delete(url, headers=headers).json()["data"]["improvement_muted_ids"] == []

    # Decided improvements cannot be muted
    dec = client.post(
        f"/api/v1/jobs/{jid}/resume-analysis/v2/improvements/{iid}/decision",
        headers=headers,
        json={"decision": "reject"},
    )
    assert dec.status_code == 200, dec.text
    assert client.post(url, headers=headers).status_code == 409


# --- preview hardening -------------------------------------------------------


def _assert_hardened(r):
    assert r.status_code == 200, r.text
    assert r.headers["content-type"].startswith("text/html")
    assert r.headers["cache-control"] == "private, no-store"
    assert r.headers["x-content-type-options"] == "nosniff"
    csp = r.headers["content-security-policy"]
    for part in (
        "default-src 'none'",
        "style-src 'unsafe-inline'",
        "script-src 'none'",
        "frame-ancestors 'none'",
    ):
        assert part in csp


def test_preview_headers_no_store():
    headers, jid = _setup("preview")
    _assert_hardened(client.get("/api/v1/resumes/me/preview", headers=headers))
    vid = _draft(headers, jid)["version_id"]
    _assert_hardened(
        client.get(f"/api/v1/jobs/{jid}/resume-versions/{vid}/preview", headers=headers)
    )
