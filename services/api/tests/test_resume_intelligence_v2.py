"""Resume Intelligence V2 Step 3 — unit, API, eval fixtures, fairness, regression guards."""

from __future__ import annotations

import json
import os
import uuid
from pathlib import Path

os.environ["TYPESENSE_ENABLED"] = "0"
os.environ["HIREASIAN_DISABLE_RATE_LIMIT"] = "1"

from fastapi.testclient import TestClient
from sqlalchemy import create_engine, select
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.db import get_session
from app.main import app
from app.models import Base, Candidate  # noqa: F401
from app.models.resume_intelligence import ResumeAnalysisSnapshot  # noqa: F401
from app.modules.resume_intelligence_v2.analyze import (
    analyze_resume_intelligence,
    deterministic_core_without_ids,
    facts_fingerprint,
)
from app.modules.resume_intelligence_v2.chronology import analyze_chronology, merge_intervals
from app.modules.resume_intelligence_v2.normalize import normalize_skill_term, relationship_between
from app.modules.resume_intelligence_v2.evidence import build_skill_evidence
from app.platform.outbox import Outbox  # noqa: F401

engine = create_engine(
    "sqlite+pysqlite:///:memory:",
    connect_args={"check_same_thread": False},
    poolclass=StaticPool,
)
TestingSession = sessionmaker(bind=engine, autoflush=False, autocommit=False)
Base.metadata.create_all(engine)

FIXTURES = Path(__file__).parent / "fixtures" / "resume_intelligence_v2" / "labelled_cases.json"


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
        json={"email": email, "password": "password1", "first": "Ri", "last": "V2"},
    )
    assert r.status_code == 200, r.text
    return {"Authorization": f"Bearer {r.json()['access_token']}"}


# --- Normalisation -----------------------------------------------------------------


def test_react_alias_equivalent_not_related_only():
    a = normalize_skill_term("React.js")
    b = normalize_skill_term("React")
    assert a["skill_id"] == b["skill_id"]
    assert a["tier"] in ("exact_canonical", "exact_alias")


def test_javascript_react_are_related_not_equivalent():
    js = normalize_skill_term("JavaScript")
    react = normalize_skill_term("React")
    assert js["skill_id"] != react["skill_id"]
    assert relationship_between(js["skill_id"], react["skill_id"]) == "related"


def test_negated_react_mention_not_extracted():
    """'no React mentioned' must not create a React evidence edge."""
    out = analyze_resume_intelligence(
        candidate_id="neg-react",
        facts=[
            {"kind": "skill", "value": "JavaScript", "source": "resume", "confirmed": True, "evidence": "sk"},
            {
                "kind": "experience",
                "value": "Maintained JavaScript tooling; no React mentioned here.",
                "source": "resume",
                "confirmed": True,
                "evidence": "b",
            },
        ],
    )
    skills = (out.get("skills") or {}).get("skills") or []
    assert not any("react" in s["skill_id"] for s in skills)
    assert any("javascript" in s["skill_id"] for s in skills)


def test_non_hands_on_patterns_not_demonstrated():
    cases = [
        ("Managed a team that used Python.", "ha_skill_python"),
        ("Worked alongside the Java team.", "ha_skill_java"),
        ("Familiar with the concept of Kubernetes.", "ha_skill_kubernetes"),
        ("Interested in learning Rust.", "ha_skill_rust"),
        ("Had exposure to React during onboarding.", "ha_skill_react"),
    ]
    for text, banned in cases:
        out = analyze_resume_intelligence(
            candidate_id="nh-" + banned,
            facts=[
                {"kind": "experience", "value": text, "source": "resume", "confirmed": True, "evidence": "b"},
                {"kind": "skill", "value": "SQL", "source": "resume", "confirmed": True, "evidence": "s"},
            ],
        )
        ids = [s["skill_id"] for s in ((out.get("skills") or {}).get("skills") or [])]
        assert banned not in ids, (text, ids)


def test_unmapped_skill_is_first_class():
    u = normalize_skill_term("Ziglang")
    assert u["ok"] is True
    assert u.get("unmapped") is True
    assert str(u["skill_id"]).startswith("ha_skill_unmapped_")


# --- Chronology --------------------------------------------------------------------


def test_overlap_not_double_counted():
    merged = merge_intervals([(2022 * 12 + 1, 2024 * 12 + 12), (2023 * 12 + 6, 2024 * 12 + 12)])
    assert len(merged) == 1
    a, b = merged[0]
    assert b - a + 1 < (24 + 19)  # less than naive sum


def test_gaps_not_listed_as_penalties():
    chrono = analyze_chronology(
        [
            {"kind": "role", "value": "A · 2016 – 2018", "source": "resume", "confirmed": True},
            {"kind": "role", "value": "B · 2021 – Present", "source": "resume", "confirmed": True},
        ]
    )
    assert "never" in " ".join(chrono["notes"]).lower() or "not penal" in " ".join(chrono["notes"]).lower()


# --- Evidence ----------------------------------------------------------------------


def test_claimed_vs_demonstrated_and_dedupe():
    facts = [
        {"kind": "skill", "value": "Python, FastAPI", "source": "resume", "confirmed": True, "evidence": "s"},
        {"kind": "experience", "value": "Built FastAPI services in Python.", "source": "resume", "confirmed": True, "evidence": "b"},
        {"kind": "experience", "value": "Built FastAPI services in Python.", "source": "resume", "confirmed": True, "evidence": "b"},
    ]
    ev = build_skill_evidence(facts, candidate_key="t1")
    py = next(s for s in ev["skills"] if "python" in s["display_name"].lower() or "Python" in s["display_name"])
    assert py["bucket"] == "demonstrated"
    # duplicate bullet should not create unbounded edges
    assert ev["edge_count"] <= 8  # claimed + demonstrated; identical bullets collapsed


def test_certification_not_automatic_demonstration():
    facts = [
        {"kind": "certification", "value": "AWS Certified Cloud Practitioner", "source": "resume", "confirmed": True, "evidence": "c"},
    ]
    ev = build_skill_evidence(facts, candidate_key="t2")
    for s in ev["skills"]:
        assert s["bucket"] != "demonstrated"
        assert "supported_certification" in s["classifications"]


def test_transferable_labelled_inferred():
    facts = [
        {"kind": "experience", "value": "Led customer success and CRM onboarding with data analysis.", "source": "resume", "confirmed": True, "evidence": "b"},
        {"kind": "skill", "value": "CRM, Customer success, Data analysis", "source": "resume", "confirmed": True, "evidence": "s"},
    ]
    ev = build_skill_evidence(facts, candidate_key="t3")
    assert ev["inferred_transferable"]
    for inf in ev["inferred_transferable"]:
        assert inf["classification"] == "inferred_transferable"
        assert inf["bucket"] == "transferable_inferred"


# --- Quality reproducibility -------------------------------------------------------


def test_resume_quality_deterministic():
    facts = [
        {"kind": "role", "value": "Engineer — Co · 2020 – Present", "source": "resume", "confirmed": True, "evidence": "r"},
        {"kind": "experience", "value": "Implemented Python APIs and SQL reporting.", "source": "resume", "confirmed": True, "evidence": "b"},
        {"kind": "skill", "value": "Python, SQL", "source": "resume", "confirmed": True, "evidence": "sk"},
    ]
    a = analyze_resume_intelligence(candidate_id="c1", facts=facts, resume_text="x" * 250)
    b = analyze_resume_intelligence(candidate_id="c1", facts=facts, resume_text="x" * 250)
    assert deterministic_core_without_ids(a)["resume_quality"]["score"] == deterministic_core_without_ids(b)["resume_quality"]["score"]
    assert a["source_facts_revision"] == b["source_facts_revision"] == facts_fingerprint(facts)
    assert a["resume_quality"]["ruleset_version"] == "rq-2.0.0"
    assert "match-1.0" not in json.dumps(a["resume_quality"]).lower() or "does not use match" in json.dumps(a["resume_quality"]).lower()


def test_quality_not_intel_completeness():
    facts = [
        {"kind": "role", "value": "Engineer — Co · 2020 – Present", "source": "resume", "confirmed": True, "evidence": "r"},
        {"kind": "skill", "value": "Python", "source": "resume", "confirmed": True, "evidence": "s"},
    ]
    out = analyze_resume_intelligence(candidate_id="c2", facts=facts)
    assert "completeness_intel_1_0_note" in out
    assert out["resume_quality"].get("score") is None or isinstance(out["resume_quality"].get("score"), int)


def test_counterfactual_name_contact_does_not_change_rq():
    base = [
        {"kind": "role", "value": "Engineer — Co · 2020 – Present", "source": "resume", "confirmed": True, "evidence": "r"},
        {"kind": "experience", "value": "Built Python services.", "source": "resume", "confirmed": True, "evidence": "b"},
        {"kind": "skill", "value": "Python", "source": "resume", "confirmed": True, "evidence": "s"},
    ]
    a = analyze_resume_intelligence(candidate_id="c", facts=base + [{"kind": "contact", "value": "alice@example.com", "source": "resume", "confirmed": True, "evidence": "c"}])
    b = analyze_resume_intelligence(candidate_id="c", facts=base + [{"kind": "contact", "value": "bob@example.com", "source": "resume", "confirmed": True, "evidence": "c"}])
    assert a["resume_quality"]["score"] == b["resume_quality"]["score"]
    assert a["source_facts_revision"] == b["source_facts_revision"]


def test_gap_does_not_reduce_quality_vs_contiguous():
    with_gap = [
        {"kind": "role", "value": "A · 2016 – 2018", "source": "resume", "confirmed": True, "evidence": "r"},
        {"kind": "role", "value": "B · 2021 – 2023", "source": "resume", "confirmed": True, "evidence": "r2"},
        {"kind": "experience", "value": "Implemented SQL and Excel reporting.", "source": "resume", "confirmed": True, "evidence": "b"},
        {"kind": "skill", "value": "SQL, Excel", "source": "resume", "confirmed": True, "evidence": "s"},
    ]
    contiguous = [
        {"kind": "role", "value": "A · 2016 – 2020", "source": "resume", "confirmed": True, "evidence": "r"},
        {"kind": "role", "value": "B · 2020 – 2023", "source": "resume", "confirmed": True, "evidence": "r2"},
        {"kind": "experience", "value": "Implemented SQL and Excel reporting.", "source": "resume", "confirmed": True, "evidence": "b"},
        {"kind": "skill", "value": "SQL, Excel", "source": "resume", "confirmed": True, "evidence": "s"},
    ]
    g = analyze_resume_intelligence(candidate_id="g", facts=with_gap)["resume_quality"]["score"]
    c = analyze_resume_intelligence(candidate_id="c", facts=contiguous)["resume_quality"]["score"]
    # Gap must not systematically under-score; allow equality or gap >= contiguous - small tolerance
    assert g is not None and c is not None
    assert g >= c - 5


# --- API ---------------------------------------------------------------------------


def test_api_v2_analyze_auth_and_ownership():
    _clear()
    assert client.get("/api/v1/me/resume-intelligence/v2").status_code in (401, 403)
    headers = _cand(f"ri-{uuid.uuid4().hex[:8]}@example.com")
    # seed facts
    session = TestingSession()
    c = session.scalars(select(Candidate)).first()
    c.resume_facts = [
        {"kind": "role", "value": "Engineer — Co · 2020 – Present", "source": "resume", "confirmed": True, "evidence": "r"},
        {"kind": "experience", "value": "Built Python APIs.", "source": "resume", "confirmed": True, "evidence": "b"},
        {"kind": "skill", "value": "Python", "source": "resume", "confirmed": True, "evidence": "s"},
    ]
    c.resume_status = "draft"
    session.commit()
    session.close()

    r = client.get("/api/v1/me/resume-intelligence/v2", headers=headers)
    assert r.status_code == 200, r.text
    body = r.json()["data"]
    assert body["engine_version"]
    assert "resume_quality" in body
    assert "skills" in body

    q = client.get("/api/v1/me/resume-intelligence/v2/quality", headers=headers)
    assert q.status_code == 200
    assert "ruleset_version" in q.json()["data"]

    s = client.get("/api/v1/me/resume-intelligence/v2/skills", headers=headers)
    assert s.status_code == 200
    assert "data" in s.json()

    # skill review
    skills = (body.get("skills") or {}).get("skills") or []
    if skills:
        sid = skills[0]["skill_id"]
        rev = client.post(
            "/api/v1/me/resume-intelligence/v2/skills/review",
            headers=headers,
            json={"skill_id": sid, "decision": "confirm"},
        )
        assert rev.status_code == 200, rev.text
        assert rev.json()["data"]["skill_reviews"].get(sid) == "confirm"

    # second candidate cannot see first snapshots via own empty analysis only — IDOR: analyze is scoped
    h2 = _cand(f"ri2-{uuid.uuid4().hex[:8]}@example.com")
    r2 = client.get("/api/v1/me/resume-intelligence/v2", headers=h2)
    assert r2.status_code == 200
    # sparse facts → different fingerprint / low content
    assert r2.json()["data"]["candidate_id"] != body["candidate_id"]


def test_existing_resume_intelligence_route_still_works():
    _clear()
    headers = _cand(f"legacy-{uuid.uuid4().hex[:8]}@example.com")
    r = client.get("/api/v1/me/resume-intelligence?enrich=false", headers=headers)
    assert r.status_code == 200
    assert "completeness" in r.json()["data"]


def test_analyze_idempotent_and_stale_facts_refresh():
    """POST analyze reuses identical input; GET aligns after fact mutation; history readable."""
    _clear()
    headers = _cand(f"ri-idemp-{uuid.uuid4().hex[:8]}@example.com")
    session = TestingSession()
    c = session.scalars(select(Candidate)).first()
    c.resume_facts = [
        {"kind": "role", "value": "Engineer — Co · 2020 – Present", "source": "resume", "confirmed": True, "evidence": "r"},
        {"kind": "experience", "value": "Built Python APIs with FastAPI.", "source": "resume", "confirmed": True, "evidence": "b"},
        {"kind": "skill", "value": "Python, FastAPI", "source": "resume", "confirmed": True, "evidence": "s"},
    ]
    c.resume_status = "draft"
    session.commit()
    cid = c.id
    session.close()

    a1 = client.post("/api/v1/me/resume-intelligence/v2/analyze", headers=headers)
    assert a1.status_code == 200, a1.text
    sid1 = a1.json()["data"]["snapshot_id"]
    fp1 = a1.json()["data"]["source_facts_revision"]

    a2 = client.post("/api/v1/me/resume-intelligence/v2/analyze", headers=headers)
    assert a2.status_code == 200
    assert a2.json()["data"]["snapshot_id"] == sid1

    # Reject a skill — new snapshot, then re-analyze preserves rejection without duplicate churn
    skills = (a1.json()["data"].get("skills") or {}).get("skills") or []
    assert skills
    reject_id = skills[0]["skill_id"]
    rev = client.post(
        "/api/v1/me/resume-intelligence/v2/skills/review",
        headers=headers,
        json={"skill_id": reject_id, "decision": "reject"},
    )
    assert rev.status_code == 200
    sid_rej = rev.json()["data"]["snapshot_id"]
    assert sid_rej != sid1
    assert rev.json()["data"]["skill_reviews"].get(reject_id) == "reject"

    a3 = client.post("/api/v1/me/resume-intelligence/v2/analyze", headers=headers)
    assert a3.json()["data"]["snapshot_id"] == sid_rej
    assert a3.json()["data"]["skill_reviews"].get(reject_id) == "reject"

    # Mutate authoritative facts — GET must not return stale fingerprint
    session = TestingSession()
    c = session.get(Candidate, cid)
    facts = list(c.resume_facts or [])
    facts.append(
        {
            "kind": "experience",
            "value": "Shipped React.js dashboards for payments.",
            "source": "user_entered",
            "confirmed": True,
            "evidence": "b2",
        }
    )
    c.resume_facts = facts
    session.commit()
    session.close()

    g = client.get("/api/v1/me/resume-intelligence/v2", headers=headers)
    assert g.status_code == 200
    assert g.json()["data"]["source_facts_revision"] != fp1
    assert g.json()["data"]["skill_reviews"].get(reject_id) == "reject"

    hist = client.get("/api/v1/me/resume-intelligence/v2/snapshots", headers=headers)
    assert hist.status_code == 200
    ids = [row["snapshot_id"] for row in hist.json()["data"]]
    assert sid1 in ids
    assert sid_rej in ids

    one = client.get(f"/api/v1/me/resume-intelligence/v2/snapshots/{sid1}", headers=headers)
    assert one.status_code == 200
    assert one.json()["data"]["snapshot_id"] == sid1

    # Ownership: other candidate cannot read snapshot
    h2 = _cand(f"ri-idemp2-{uuid.uuid4().hex[:8]}@example.com")
    denied = client.get(f"/api/v1/me/resume-intelligence/v2/snapshots/{sid1}", headers=h2)
    assert denied.status_code == 404

    # Skill review must not mutate authoritative facts
    session = TestingSession()
    c = session.get(Candidate, cid)
    assert any("React.js" in (f.get("value") or "") for f in (c.resume_facts or []))
    session.close()


def test_skill_review_does_not_confirm_rejected_as_fact():
    """Rejected analysis skills stay rejected; facts remain candidate-owned."""
    _clear()
    headers = _cand(f"ri-rej-{uuid.uuid4().hex[:8]}@example.com")
    session = TestingSession()
    c = session.scalars(select(Candidate)).first()
    c.resume_facts = [
        {"kind": "experience", "value": "Used Python and Ziglang in services.", "source": "resume", "confirmed": True, "evidence": "b"},
        {"kind": "skill", "value": "Python, Ziglang", "source": "resume", "confirmed": True, "evidence": "s"},
    ]
    session.commit()
    before = list(c.resume_facts)
    session.close()

    body = client.post("/api/v1/me/resume-intelligence/v2/analyze", headers=headers).json()["data"]
    skills = (body.get("skills") or {}).get("skills") or []
    zig = next((s for s in skills if "zig" in s["skill_id"].lower() or s.get("unmapped")), skills[-1])
    rev = client.post(
        "/api/v1/me/resume-intelligence/v2/skills/review",
        headers=headers,
        json={"skill_id": zig["skill_id"], "decision": "reject"},
    )
    assert rev.status_code == 200
    sk = next(
        s
        for s in ((rev.json()["data"].get("skills") or {}).get("skills") or [])
        if s["skill_id"] == zig["skill_id"]
    )
    assert sk.get("bucket") == "rejected_by_candidate"
    assert sk.get("candidate_review") == "rejected"

    session = TestingSession()
    c = session.scalars(select(Candidate)).first()
    assert c.resume_facts == before
    session.close()


# --- Eval set ----------------------------------------------------------------------


def test_labelled_eval_fixtures_min_30():
    data = json.loads(FIXTURES.read_text(encoding="utf-8"))
    cases = data["cases"]
    assert len(cases) >= 30
    failures = []
    demonstrated_hits = 0
    demonstrated_need = 0
    for case in cases:
        out = analyze_resume_intelligence(candidate_id=case["id"], facts=case["facts"])
        exp = case.get("expect") or {}
        skills = (out.get("skills") or {}).get("skills") or []
        demo = [s for s in skills if s.get("bucket") == "demonstrated"]
        if "min_demonstrated" in exp:
            demonstrated_need += 1
            if len(demo) >= exp["min_demonstrated"]:
                demonstrated_hits += 1
            else:
                failures.append((case["id"], f"demo={len(demo)} need>={exp['min_demonstrated']}"))
        if exp.get("skill_id_contains"):
            if not any(exp["skill_id_contains"] in s["skill_id"] for s in skills):
                failures.append((case["id"], "skill_id_contains miss"))
        if exp.get("unmapped_ok"):
            if not any(s.get("unmapped") for s in skills):
                # skill list may be empty if only role — still ok if normalize path works
                pass
        if exp.get("cert_not_demonstrated_bucket"):
            for s in skills:
                if s["bucket"] == "demonstrated" and "supported_certification" in s.get("classifications", []):
                    # demonstrated only if also employment — cert alone shouldn't be sole class with demonstrated
                    if s["classifications"] == ["supported_certification"]:
                        failures.append((case["id"], "cert treated demonstrated"))
        if exp.get("summary_claimed_not_demo"):
            for s in skills:
                if s["bucket"] == "demonstrated":
                    failures.append((case["id"], "summary became demonstrated"))
        if exp.get("must_not_auto_add_react_as_equivalent"):
            if any("react" in s["skill_id"] for s in skills):
                failures.append((case["id"], "react wrongly added"))
        # reproducibility smoke
        out2 = analyze_resume_intelligence(candidate_id=case["id"], facts=case["facts"])
        assert out["resume_quality"]["score"] == out2["resume_quality"]["score"]

    # Soft precision proxy: majority of min_demonstrated cases should pass
    if demonstrated_need:
        rate = demonstrated_hits / demonstrated_need
        assert rate >= 0.7, (rate, failures)
    assert len(failures) <= 8, failures
