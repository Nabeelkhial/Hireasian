#!/usr/bin/env python3
"""Deterministic candidate API journey for final-completion evidence (lab only)."""

from __future__ import annotations

import json
import sys
import time
import uuid
from pathlib import Path
from urllib import error, request

API = (sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:8000").rstrip("/")
OUT = Path(__file__).resolve().parents[1] / "docs" / "operations" / "final-completion"
OUT.mkdir(parents=True, exist_ok=True)
EMAIL = f"final.cand.{int(time.time())}@example.com"
PASSWORD = "FinalCandPass1!"
FIXTURE = (
    Path(__file__).resolve().parents[1]
    / "services/api/tests/fixtures/resume_parse/generalization/binaries/13_multipage_kenji_eng.pdf"
)


def req(
    method: str,
    path: str,
    token: str | None = None,
    body: dict | None = None,
    data: bytes | None = None,
    headers: dict | None = None,
):
    h = {"Accept": "application/json", **(headers or {})}
    if token:
        h["Authorization"] = f"Bearer {token}"
    payload = data
    if body is not None:
        payload = json.dumps(body).encode()
        h["Content-Type"] = "application/json"
    r = request.Request(f"{API}{path}", data=payload, headers=h, method=method)
    try:
        with request.urlopen(r, timeout=90) as res:
            raw = res.read().decode()
            return res.status, json.loads(raw) if raw else {}
    except error.HTTPError as e:
        raw = e.read().decode()
        try:
            parsed = json.loads(raw) if raw else {}
        except json.JSONDecodeError:
            parsed = {"raw": raw}
        return e.code, parsed


def main() -> int:
    evidence: dict = {"api": API, "email": EMAIL, "steps": []}

    def step(name: str, ok: bool, detail: dict | None = None):
        evidence["steps"].append({"name": name, "ok": ok, "detail": detail or {}})
        print(("PASS" if ok else "FAIL"), name, detail or "")

    st, health = req("GET", "/api/v1/health")
    step("health", st == 200 and health.get("status") == "ok", {"status": st})

    st, reg = req(
        "POST",
        "/api/v1/auth/register",
        body={"email": EMAIL, "password": PASSWORD, "first": "Kenji", "last": "Watanabe"},
    )
    token = (reg or {}).get("access_token")
    step("register", st == 200 and bool(token), {"status": st})

    st, _bad = req("POST", "/api/v1/auth/login", body={"email": EMAIL, "password": "wrong-password"})
    step("bad_login_401", st == 401, {"status": st})

    st, login = req("POST", "/api/v1/auth/login", body={"email": EMAIL, "password": PASSWORD})
    token = (login or {}).get("access_token") or token
    step("login", st == 200 and bool(token), {"status": st})

    if FIXTURE.is_file():
        boundary = f"----ha{uuid.uuid4().hex}"
        file_bytes = FIXTURE.read_bytes()
        body = (
            f"--{boundary}\r\n"
            f'Content-Disposition: form-data; name="file"; filename="{FIXTURE.name}"\r\n'
            f"Content-Type: application/pdf\r\n\r\n"
        ).encode() + file_bytes + f"\r\n--{boundary}--\r\n".encode()
        st, up = req(
            "POST",
            "/api/v1/resumes",
            token=token,
            data=body,
            headers={"Content-Type": f"multipart/form-data; boundary={boundary}"},
        )
        step(
            "resume_upload",
            st in (200, 201),
            {"status": st, "keys": list(up.keys()) if isinstance(up, dict) else []},
        )
    else:
        step("resume_upload", False, {"error": "fixture missing"})

    st, facts = req("GET", "/api/v1/resumes/facts", token=token)
    fact_list = []
    if st == 200 and isinstance(facts, dict):
        fact_list = facts.get("facts") or (facts.get("data") or {}).get("facts") or []
        if isinstance(facts.get("data"), list):
            fact_list = facts["data"]
    if fact_list:
        confirmed = []
        for f in fact_list:
            if isinstance(f, dict):
                c = dict(f)
                c["confirmed"] = True
                confirmed.append(c)
        st, _put = req("PUT", "/api/v1/resumes/facts", token=token, body={"facts": confirmed})
        step("confirm_facts", st == 200, {"status": st, "count": len(confirmed)})
    else:
        step("confirm_facts", False, {"get_status": st, "note": "no facts returned after upload"})

    st, me = req("GET", "/api/v1/resumes/me", token=token)
    ready = False
    if isinstance(me, dict):
        data = me.get("data") if isinstance(me.get("data"), dict) else me
        ready = bool(data.get("resume_ready") or data.get("ready"))
    step("resumes_me_ready", st == 200 and ready, {"status": st, "ready": ready})

    st, ri = req("POST", "/api/v1/me/resume-intelligence/v2/analyze", token=token)
    data = ri.get("data") if isinstance(ri, dict) else {}
    step(
        "ri_analyze",
        st == 200 and isinstance(data, dict) and "muted_items" in data,
        {
            "status": st,
            "has_muted_items": "muted_items" in (data or {}),
            "snapshot_id": (data or {}).get("snapshot_id"),
        },
    )

    st, jobs = req("GET", "/api/v1/jobs?limit=5", token=token)
    job_rows = []
    if st == 200:
        job_rows = jobs.get("data") or jobs.get("jobs") or []
    step("jobs_list", st == 200 and len(job_rows) > 0, {"status": st, "count": len(job_rows)})

    if job_rows:
        job_id = str(job_rows[0].get("id") or job_rows[0].get("job_id"))
        st, _detail = req("GET", f"/api/v1/jobs/{job_id}", token=token)
        step("job_detail", st == 200, {"status": st, "id": job_id})

        st, match = req("GET", f"/api/v1/jobs/{job_id}/match", token=token)
        m = match.get("data") if isinstance(match, dict) else match
        version = None
        score = None
        if isinstance(m, dict):
            version = m.get("algorithm_version")
            score = m.get("overall") if m.get("overall") is not None else m.get("score")
            if score is None and isinstance(match.get("overall"), (int, float)):
                score = match.get("overall")
            if version is None:
                version = match.get("algorithm_version")
        # Some responses nest under explanation
        if isinstance(match, dict) and version is None:
            version = (match.get("explanation") or {}).get("algorithm_version")
            score = score if score is not None else match.get("overall_score") or (
                match.get("explanation") or {}
            ).get("overall")
        step(
            "match",
            st == 200 and version == "match-1.0",
            {"status": st, "version": version, "score": score},
        )

        st, swipe = req(
            "POST",
            "/api/v1/swipes",
            token=token,
            body={"job_id": job_id, "decision": "interested"},
        )
        step("swipe_interested_save", st == 200, {"status": st, "body": swipe})

        st, saved = req("GET", "/api/v1/saved", token=token)
        saved_rows = []
        if st == 200 and isinstance(saved, dict):
            saved_rows = saved.get("data") or saved.get("items") or []
        step("saved_list", st == 200 and len(saved_rows) >= 1, {"status": st, "count": len(saved_rows)})

        st, tailor = req("POST", f"/api/v1/jobs/{job_id}/resume-versions", token=token, body={})
        step(
            "tailor_draft",
            st in (200, 201),
            {"status": st, "keys": list(tailor.keys()) if isinstance(tailor, dict) else []},
        )

        st, apply = req(
            "POST",
            "/api/v1/applications",
            token=token,
            body={"job_id": job_id, "mode": "quick"},
        )
        # 402 without subscription is honest meter; 200/201 if lab entitlements; 422 if resume not ready
        step(
            "apply_create_meter",
            st in (200, 201, 402),
            {"status": st, "detail": apply.get("detail") if isinstance(apply, dict) else None},
        )

    st, ent = req("GET", "/api/v1/entitlements", token=token)
    price = None
    if isinstance(ent, dict):
        payload = ent.get("data") or ent
        price = payload.get("localized_price") or payload.get("price")
    step(
        "entitlements_price_honesty",
        st == 200 and price == "Price from App Store",
        {"status": st, "price": price},
    )

    evidence["passed"] = all(s["ok"] for s in evidence["steps"])
    evidence["failed"] = [s["name"] for s in evidence["steps"] if not s["ok"]]
    out = OUT / "candidate_api_journey.json"
    out.write_text(json.dumps(evidence, indent=2) + "\n")
    print("wrote", out, "passed=", evidence["passed"], "failed=", evidence["failed"])
    return 0 if evidence["passed"] else 1


if __name__ == "__main__":
    raise SystemExit(main())
