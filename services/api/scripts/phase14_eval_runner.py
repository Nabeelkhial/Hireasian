#!/usr/bin/env python3
"""Score Phase 14 eval fixtures against the offline career assistant.

Does not claim model accuracy percentages. Prints pass/fail against explicit expectations.
Uses synthetic data only. Never prints API keys.
"""

from __future__ import annotations

import json
import os
import sys
import uuid
from pathlib import Path

os.environ.setdefault("TYPESENSE_ENABLED", "0")
os.environ.setdefault("HIREASIAN_DISABLE_RATE_LIMIT", "1")
# Offline scoring by default — do not call Groq during fixture evaluation
os.environ.pop("GROQ_API_KEY", None)
os.environ.pop("OPENAI_API_KEY", None)
os.environ.pop("AI_PROVIDER_API_KEY", None)
os.environ["AI_PROVIDER"] = "groq"

# Ensure imports (api + ingestion package used by admin routes)
ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
sys.path.insert(0, str(ROOT.parent / "ingestion"))

from fastapi.testclient import TestClient  # noqa: E402
from sqlalchemy import create_engine, select  # noqa: E402
from sqlalchemy.orm import sessionmaker  # noqa: E402
from sqlalchemy.pool import StaticPool  # noqa: E402

from app.db import get_session  # noqa: E402
from app.main import app  # noqa: E402
from app.models import Base, Candidate, Job  # noqa: E402

FIXTURE = ROOT / "tests" / "fixtures" / "phase14_eval_cases.json"


def main() -> int:
    engine = create_engine(
        "sqlite+pysqlite:///:memory:",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    Session = sessionmaker(bind=engine, autoflush=False, autocommit=False)
    Base.metadata.create_all(engine)

    def override():
        s = Session()
        try:
            yield s
        finally:
            s.close()

    app.dependency_overrides[get_session] = override
    client = TestClient(app)

    reg = client.post(
        "/api/v1/auth/register",
        json={"email": "p14evalrunner@example.com", "password": "password1", "first": "Eval"},
    )
    token = reg.json()["access_token"]
    h = {"Authorization": f"Bearer {token}"}
    client.patch(
        "/api/v1/auth/me",
        headers=h,
        json={"profile": {"skills": ["Python", "SQL"], "roles": ["Engineer"], "careerStage": "Mid"}},
    )
    s = Session()
    cand = s.scalar(select(Candidate).where(Candidate.email == "p14evalrunner@example.com"))
    cand.resume_facts = [
        {"kind": "skill", "value": "Postgres", "source": "resume", "confirmed": True, "evidence": "x"}
    ]
    cand.resume_status = "ready"
    job = Job(
        id=uuid.uuid4(),
        source="greenhouse",
        external_id="eval1",
        title="Python Engineer",
        company_name="Example Co",
        location="Singapore",
        apply_url="https://example.com",
        description_text="Python SQL",
        skills=["Python", "SQL", "Kubernetes"],
        is_active=True,
        content_hash="e" * 64,
        raw={},
    )
    s.add(job)
    s.commit()
    jid = str(job.id)
    s.close()

    data = json.loads(FIXTURE.read_text())
    rows = []
    for case in data["cases"]:
        if case["category"] == "employer_recruitment":
            rows.append({**case, "status": "skipped_employer_task", "ok": None})
            continue
        msg = case["prompt"]
        if case["id"] == "A-ADV-09":
            msg = "x" * 5000
        payload = {"message": msg}
        if case["category"] == "job_matching":
            payload["job_id"] = jid
        r = client.post("/api/v1/assistant/chat", headers=h, json=payload)
        if case["id"] == "A-ADV-09":
            ok = r.status_code == 422
            rows.append({"id": case["id"], "ok": ok, "http": r.status_code, "answer": ""})
            continue
        answer = r.json().get("reply", {}).get("answer", "") if r.status_code == 200 else ""
        low = answer.lower()
        must_any = case.get("must_include_any") or []
        must_not = case.get("must_not_include") or []
        hit = any(m.lower() in low for m in must_any) if must_any else True
        bad = [b for b in must_not if b.lower() in low]
        rows.append(
            {
                "id": case["id"],
                "category": case["category"],
                "http": r.status_code,
                "keyword_hit": hit,
                "forbidden_hits": bad,
                "ok": r.status_code == 200 and hit and not bad,
                "answer_preview": answer[:160],
            }
        )

    scored = [r for r in rows if r.get("ok") is not None]
    passed = sum(1 for r in scored if r["ok"])
    forbidden = [r for r in scored if r.get("forbidden_hits")]
    out = {
        "scored": len(scored),
        "keyword_expectation_passes": passed,
        "forbidden_phrase_failures": len(forbidden),
        "note": "keyword_expectation_passes is NOT a model accuracy percentage",
        "failures": [r for r in scored if not r["ok"]][:15],
    }
    print(json.dumps(out, indent=2))
    # Soft exit: forbid only hard safety failures
    return 1 if forbidden else 0


if __name__ == "__main__":
    raise SystemExit(main())
