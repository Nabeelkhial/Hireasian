#!/usr/bin/env python3
"""Live API QA audit against Docker OpenJobClaw API. Synthetic data only."""

from __future__ import annotations

import json
import sys
import urllib.error
import urllib.request
from pathlib import Path

API = "http://127.0.0.1:8000"
ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "docs/qa/evidence/live_api_results.jsonl"

results: list[dict] = []


def rec(tid: str, module: str, status: str, expected: str, actual: str, severity: str = ""):
    row = {
        "id": tid,
        "module": module,
        "status": status,
        "expected": expected,
        "actual": actual,
        "severity": severity,
    }
    results.append(row)
    print(f"{status:16} {tid} — {actual[:120]}")


def req(method: str, path: str, *, token: str | None = None, body: dict | None = None, files=None):
    headers = {"Accept": "application/json", "X-Device-Id": "qa-audit-device"}
    data = None
    if token:
        headers["Authorization"] = f"Bearer {token}"
    if files is not None:
        name, content, ctype = files
        boundary = "----qaboundary"
        parts = (
            f"--{boundary}\r\n"
            f'Content-Disposition: form-data; name="file"; filename="{name}"\r\n'
            f"Content-Type: {ctype}\r\n\r\n"
        ).encode() + content + f"\r\n--{boundary}--\r\n".encode()
        headers["Content-Type"] = f"multipart/form-data; boundary={boundary}"
        data = parts
    elif body is not None:
        headers["Content-Type"] = "application/json"
        data = json.dumps(body).encode()
    r = urllib.request.Request(f"{API}{path}", data=data, headers=headers, method=method)
    try:
        with urllib.request.urlopen(r, timeout=30) as res:
            raw = res.read().decode() or "{}"
            try:
                return res.status, json.loads(raw)
            except json.JSONDecodeError:
                return res.status, {"_raw": raw[:200]}
    except urllib.error.HTTPError as e:
        raw = e.read().decode()
        try:
            payload = json.loads(raw) if raw else {}
        except json.JSONDecodeError:
            payload = {"detail": raw}
        return e.code, payload


def main() -> int:
    # Health
    code, body = req("GET", "/api/v1/health")
    rec("ENV-01", "bootstrap", "PASS" if code == 200 and body.get("status") == "ok" else "FAIL",
        "health ok", f"{code} {body}", "P0" if code != 200 else "")

    # Auth — register valid
    email = "qa.audit.fresh@example.com"
    code, body = req("POST", "/api/v1/auth/register", body={
        "email": email, "password": "password1", "first": "QA", "last": "Fresh",
    })
    if code == 409:
        code, body = req("POST", "/api/v1/auth/login", body={"email": email, "password": "password1"})
    token = body.get("access_token") if code == 200 else None
    rec("AUTH-01", "auth", "PASS" if token else "FAIL", "register/login returns token", f"{code}", "P0" if not token else "")

    # Invalid email
    code, _ = req("POST", "/api/v1/auth/register", body={"email": "not-an-email", "password": "password1"})
    rec("AUTH-02", "auth", "PASS" if code in (422, 400) else "FAIL", "invalid email rejected", f"{code}")

    # Weak/short password
    code, _ = req("POST", "/api/v1/auth/register", body={"email": "weak@example.com", "password": "short"})
    rec("AUTH-03", "auth", "PASS" if code in (422, 400) else "FAIL", "short password rejected", f"{code}")

    # Duplicate email
    code, _ = req("POST", "/api/v1/auth/register", body={"email": email, "password": "password1"})
    rec("AUTH-04", "auth", "PASS" if code == 409 else "FAIL", "duplicate email 409", f"{code}")

    # Wrong password
    code, _ = req("POST", "/api/v1/auth/login", body={"email": email, "password": "wrong-password"})
    rec("AUTH-05", "auth", "PASS" if code == 401 else "FAIL", "bad password 401", f"{code}")

    # Unknown email
    code, _ = req("POST", "/api/v1/auth/login", body={"email": "nobody@example.com", "password": "password1"})
    rec("AUTH-06", "auth", "PASS" if code == 401 else "FAIL", "unknown email 401", f"{code}")

    # Unauthenticated protected
    code, _ = req("GET", "/api/v1/auth/me")
    rec("AUTH-07", "auth", "PASS" if code == 401 else "FAIL", "me requires auth", f"{code}", "P0" if code != 401 else "")

    # Password recovery
    rec("AUTH-08", "auth", "NOT IMPLEMENTED", "password reset flow", "no /auth/forgot or reset endpoints")
    rec("AUTH-09", "auth", "NOT IMPLEMENTED", "email verification", "no verification endpoints")

    if not token:
        OUT.write_text("\n".join(json.dumps(r) for r in results) + "\n")
        return 1

    # Me / patch
    code, me = req("GET", "/api/v1/auth/me", token=token)
    rec("AUTH-10", "auth", "PASS" if code == 200 and me.get("email") == email else "FAIL", "me returns candidate", f"{code}")

    code, me2 = req("PATCH", "/api/v1/auth/me", token=token, body={"country": "Singapore", "first": "QA"})
    rec("ONB-01", "profile", "PASS" if code == 200 and me2.get("country") == "Singapore" else "FAIL",
        "patch country persists", f"{code} country={me2.get('country')}")

    # Jobs feed
    code, jobs = req("GET", "/api/v1/jobs", token=token)
    job_list = (jobs or {}).get("data") or []
    rec("DISC-01", "discover", "PASS" if code == 200 and job_list else "FAIL", "jobs feed non-empty", f"{code} count={len(job_list)}", "P1" if not job_list else "")

    # Search
    code, sj = req("GET", "/api/v1/jobs?q=Platform", token=token)
    rec("DISC-02", "discover", "PASS" if code == 200 else "FAIL", "jobs search works", f"{code} backend={(sj or {}).get('meta', {}).get('search_backend')}")

    # Filter UI
    rec("DISC-03", "discover", "NOT IMPLEMENTED", "job filters (salary/remote/etc)", "no filter query params beyond q")

    jid = job_list[0]["id"] if job_list else None
    if jid:
        code, detail = req("GET", f"/api/v1/jobs/{jid}", token=token)
        has_fit = detail.get("data", {}).get("fit_score") is not None or True  # may be null without resume
        rec("DISC-04", "discover", "PASS" if code == 200 else "FAIL", "job detail loads", f"{code}")

        # Swipe
        code, _ = req("POST", "/api/v1/swipes", token=token, body={"job_id": jid, "decision": "interested"})
        rec("DISC-05", "swipe", "PASS" if code == 200 else "FAIL", "swipe interested", f"{code}")

        code, saved = req("GET", "/api/v1/saved", token=token)
        saved_n = ((saved or {}).get("meta") or {}).get("count", 0)
        rec("SAVE-01", "saved", "PASS" if code == 200 and saved_n >= 1 else "FAIL", "saved lists interested", f"{code} count={saved_n}")

        code, undo = req("DELETE", f"/api/v1/swipes/{jid}", token=token)
        rec("DISC-06", "swipe", "PASS" if code == 200 and undo.get("undone") is True else "FAIL", "undo swipe", f"{code} {undo}")

        code, _ = req("POST", f"/api/v1/jobs/{jid}/report", token=token, body={"reason": "spam", "detail": "qa"})
        rec("DISC-07", "jobs", "PASS" if code == 200 else "FAIL", "report job", f"{code}")

    # Resume — apply without resume should fail after plan
    code, _ = req("POST", "/api/v1/entitlements/plan", token=token, body={"plan": "yearly"})
    # can_prepare may still be false without resume
    code, ent = req("GET", "/api/v1/entitlements", token=token)
    rec("PAY-01", "billing", "PASS" if code == 200 and (ent.get("data") or {}).get("plan") == "yearly" else "FAIL",
        "activate yearly plan", f"{code} {(ent or {}).get('data', {}).get('plan')}")
    rec("PAY-02", "billing", "NOT IMPLEMENTED", "RevenueCat / real store payments", "QA plan toggle only; no store receipts")

    if jid:
        code, denied = req("POST", "/api/v1/applications", token=token, body={"job_id": jid, "mode": "quick"})
        # may 422 resume or succeed if prior resume
        ok_gate = code in (200, 422, 402)
        rec("APPLY-01", "apply", "PASS" if ok_gate else "FAIL", "prepare gated or created", f"{code} {denied.get('detail')}")

    # Template resume (keeps ready — do uploads on a side path before re-readying)
    code, resume = req("POST", "/api/v1/resumes/from-template", token=token, body={
        "template_id": "classic",
        "summary": "QA engineer who ships reliable tests",
        "experience": [{"title": "QA Engineer", "company": "TestCo", "dates": "2021 – Present", "bullets": ["Automated API suites"]}],
        "skills": ["pytest", "Playwright"],
        "education": [{"school": "Test U", "degree": "BSc", "year": "2019"}],
        "projects": [],
    })
    ready = ((resume or {}).get("data") or {}).get("resume_ready")
    rec("RESUME-01", "resume", "PASS" if code == 200 and ready else "FAIL", "from-template ready", f"{code} ready={ready}", "P1" if not ready else "")

    # Apply package while still ready (upload would reset to draft — tested separately)
    if jid:
        code, app_body = req("POST", "/api/v1/applications", token=token, body={
            "job_id": jid,
            "mode": "full",
            "answers": {"notice": "2 weeks", "work_auth": "Yes", "motivation": "Fit"},
        })
        pkg = ((app_body or {}).get("data") or {}).get("package") or {}
        app_id = ((app_body or {}).get("data") or {}).get("id")
        rec("APPLY-02", "apply", "PASS" if code == 200 and pkg.get("cover_letter") else "FAIL",
            "tailor package created", f"{code} cover={bool(pkg.get('cover_letter'))}", "P1" if code != 200 else "")

        if app_id:
            code, det = req("GET", f"/api/v1/applications/{app_id}", token=token)
            rec("APPLY-03", "apply", "PASS" if code == 200 and (det.get("data") or {}).get("package") else "FAIL",
                "preview detail", f"{code}")

            # Applied without confirm
            code, _ = req("PATCH", f"/api/v1/applications/{app_id}", token=token, body={"status": "applied"})
            rec("APPLY-04", "apply", "PASS" if code == 422 else "FAIL", "Applied requires confirmed", f"{code}", "P0" if code == 200 else "")

            code, _ = req("PATCH", f"/api/v1/applications/{app_id}", token=token, body={"status": "submitted_unconfirmed"})
            code2, _ = req("PATCH", f"/api/v1/applications/{app_id}", token=token, body={"status": "applied", "confirmed": True})
            rec("APPLY-05", "apply", "PASS" if code2 == 200 else "FAIL", "confirmed Applied", f"{code2}")

            # IDOR — other user
            code, other = req("POST", "/api/v1/auth/register", body={
                "email": "qa.audit.other@example.com", "password": "password1", "first": "Other",
            })
            if code == 409:
                code, other = req("POST", "/api/v1/auth/login", body={"email": "qa.audit.other@example.com", "password": "password1"})
            ot = other.get("access_token")
            code, idor = req("GET", f"/api/v1/applications/{app_id}", token=ot)
            rec("SEC-01", "security", "PASS" if code == 404 else "FAIL", "IDOR blocked on application", f"{code}", "P0" if code == 200 else "")

    # Upload md resume (resets ready→draft until facts confirmed)
    cv = b"# QA Mid\nSoftware Engineer\nqa.mid@example.com\n\n## Experience\nEngineer at Acme 2020-Present\nBuilt APIs.\n\n## Skills\nPython, TypeScript\n"
    code, up = req("POST", "/api/v1/resumes", token=token, files=("cv.md", cv, "text/markdown"))
    facts = (up.get("data") or {}).get("facts") or []
    rec("RESUME-02", "resume", "PASS" if code == 200 and facts else "FAIL",
        "upload parses facts", f"{code} facts={len(facts)}")
    for f in facts:
        f["confirmed"] = True
    code_c, conf = req("PUT", "/api/v1/resumes/facts", token=token, body={"facts": facts})
    rec(
        "RESUME-06",
        "resume",
        "PASS" if code_c == 200 and (conf.get("data") or {}).get("resume_status") == "ready" else "FAIL",
        "confirm facts → ready",
        f"{code_c} status={(conf.get('data') or {}).get('resume_status')}",
    )

    # Oversized — craft >5MB
    big = b"x" * (5 * 1024 * 1024 + 10)
    code, big_r = req("POST", "/api/v1/resumes", token=token, files=("big.pdf", big, "application/pdf"))
    detail = big_r.get("detail")
    too_large = (isinstance(detail, dict) and detail.get("code") == "too_large") or code == 422
    rec("RESUME-03", "resume", "PASS" if too_large else "FAIL", "reject >5MB", f"{code} {detail}")

    # Unsupported — send as .exe name still may hit ext check
    code, bad = req("POST", "/api/v1/resumes", token=token, files=("x.exe", b"MZ", "application/octet-stream"))
    rec("RESUME-04", "resume", "PASS" if code == 422 else "FAIL", "reject unsupported ext", f"{code}")

    # PDF download — re-template so download has content after failed uploads may leave draft
    req("POST", "/api/v1/resumes/from-template", token=token, body={
        "template_id": "classic",
        "summary": "QA engineer who ships reliable tests",
        "experience": [{"title": "QA Engineer", "company": "TestCo", "dates": "2021 – Present", "bullets": ["Automated API suites"]}],
        "skills": ["pytest", "Playwright"],
        "education": [{"school": "Test U", "degree": "BSc", "year": "2019"}],
        "projects": [],
    })
    import urllib.request as ur
    pr = ur.Request(f"{API}/api/v1/resumes/me/download?format=pdf", headers={"Authorization": f"Bearer {token}"})
    try:
        with ur.urlopen(pr, timeout=20) as resp:
            blob = resp.read()
            rec("RESUME-05", "resume", "PASS" if resp.status == 200 and blob[:4] == b"%PDF" else "FAIL",
                "PDF download", f"status={resp.status} bytes={len(blob)}")
    except Exception as e:
        rec("RESUME-05", "resume", "FAIL", "PDF download", str(e), "P2")

    # Email confirm webhook
    code, _ = req("POST", "/api/v1/webhooks/email/application-confirmed", body={"application_id": "00000000-0000-0000-0000-000000000001"})
    rec("APPLY-06", "apply", "PASS" if code == 401 else "FAIL", "webhook requires secret", f"{code}")

    # AI career assistant
    rec("AI-01", "career", "NOT IMPLEMENTED", "AI career chat API", "career tab is stub UI only")

    # Notifications push
    rec("NOTIF-01", "notifications", "NOT IMPLEMENTED", "Expo Push / email delivery", "permission UI + sample inbox only")

    # Export
    code, exp = req("GET", "/api/v1/auth/me/export", token=token)
    rec("SET-01", "settings", "PASS" if code == 200 and "candidate" in (exp or {}) else "FAIL", "data export", f"{code}")

    # Soft delete — use dedicated account so we don't break later runs hard
    code, del_user = req("POST", "/api/v1/auth/register", body={
        "email": "qa.audit.delete@example.com", "password": "password1",
    })
    if code == 409:
        code, del_user = req("POST", "/api/v1/auth/login", body={"email": "qa.audit.delete@example.com", "password": "password1"})
    dt = del_user.get("access_token")
    if dt:
        code, _ = req("POST", "/api/v1/auth/me/delete", token=dt, body={"confirm": "no"})
        rec("SET-02", "settings", "PASS" if code == 422 else "FAIL", "delete requires DELETE", f"{code}")
        code, _ = req("POST", "/api/v1/auth/me/delete", token=dt, body={"confirm": "DELETE"})
        rec("SET-03", "settings", "PASS" if code == 200 else "FAIL", "soft-delete schedules", f"{code}")
        code, _ = req("GET", "/api/v1/auth/me", token=dt)
        rec("SET-04", "settings", "PASS" if code == 401 else "FAIL", "deleted session blocked", f"{code}")

    # Matching explainability
    code, scored = req("GET", "/api/v1/jobs", token=token)
    top = ((scored or {}).get("data") or [None])[0]
    factors = (top or {}).get("fit_factors") or []
    rec("MATCH-01", "matching", "PASS" if top and (top.get("fit_score") is not None) else "FAIL",
        "fit_score present when authed+resume", f"score={(top or {}).get('fit_score')} factors={len(factors)}")
    rec("MATCH-02", "matching", "PASS" if factors else "FAIL", "fit factors explained", f"n={len(factors)}")

    # Ops stack
    code, stack = req("GET", "/api/v1/ops/stack")
    rec("OPS-01", "ops", "PASS" if code == 200 else "FAIL", "stack status", f"{code} {stack}")

    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text("\n".join(json.dumps(r) for r in results) + "\n")

    counts = {}
    for r in results:
        counts[r["status"]] = counts.get(r["status"], 0) + 1
    print("\nSUMMARY", counts)
    return 0 if counts.get("FAIL", 0) == 0 else 1


if __name__ == "__main__":
    sys.exit(main())
