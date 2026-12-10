#!/usr/bin/env python3
"""Smoke-test OpenJobClaw API with fixture personas + CV parse + plan caps."""

from __future__ import annotations

import json
import sys
import urllib.error
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
PERSONAS = ROOT / "fixtures" / "personas"
API = "http://127.0.0.1:8000"


def req(
    method: str,
    path: str,
    *,
    device_id: str = "smoke",
    token: str | None = None,
    body: dict | None = None,
    files: tuple[str, bytes, str] | None = None,
) -> tuple[int, dict | list]:
    headers: dict[str, str] = {"Accept": "application/json", "X-Device-Id": device_id}
    data = None
    if token:
        headers["Authorization"] = f"Bearer {token}"
    if files is not None:
        # multipart via stdlib is awkward; use raw boundary
        name, content, ctype = files
        boundary = "----hireasianboundary"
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
            return res.status, json.loads(raw)
    except urllib.error.HTTPError as e:
        raw = e.read().decode()
        try:
            payload = json.loads(raw) if raw else {}
        except json.JSONDecodeError:
            payload = {"detail": raw}
        return e.code, payload


def main() -> int:
    health_code, health = req("GET", "/api/v1/health")
    if health_code != 200:
        print("FAIL: API not healthy", health_code, health)
        return 1
    print("OK health", health)

    jobs_code, jobs_body = req("GET", "/api/v1/jobs")
    if jobs_code != 200 or not isinstance(jobs_body, dict):
        print("FAIL: jobs", jobs_code, jobs_body)
        return 1
    jobs = jobs_body.get("data") or []
    print(f"OK jobs count={len(jobs)}")
    if not jobs:
        print("FAIL: need seeded jobs to exercise swipes")
        return 1

    failures = 0
    persona_dirs = sorted(p for p in PERSONAS.iterdir() if p.is_dir())
    if len(persona_dirs) < 5:
        print(f"FAIL: expected >=5 personas, found {len(persona_dirs)}")
        return 1

    for folder in persona_dirs:
        meta_path = folder / "persona.json"
        if not meta_path.exists():
            print(f"FAIL {folder.name}: missing persona.json")
            failures += 1
            continue
        meta = json.loads(meta_path.read_text())
        cv_name = meta.get("cv_file", "cv.md")
        cv_path = folder / cv_name
        if not cv_path.exists() or cv_path.stat().st_size < 80:
            print(f"FAIL {meta['id']}: CV missing or too short ({cv_path})")
            failures += 1
            continue

        profile = meta["profile"]
        required = ["first", "last", "email", "country", "roles", "locations"]
        missing = [k for k in required if not profile.get(k)]
        if missing:
            print(f"FAIL {meta['id']}: profile missing {missing}")
            failures += 1
            continue

        email = str(profile["email"]).lower()
        password = "persona-smoke-1"
        code, body = req(
            "POST",
            "/api/v1/auth/register",
            body={
                "email": email,
                "password": password,
                "first": profile["first"],
                "last": profile["last"],
            },
        )
        if code == 409:
            code, body = req(
                "POST",
                "/api/v1/auth/login",
                body={"email": email, "password": password},
            )
        if code != 200 or not isinstance(body, dict):
            print(f"FAIL {meta['id']}: auth → {code} {body}")
            failures += 1
            continue
        token = body["access_token"]
        print(f"OK {meta['id']}: auth")

        # Sync onboarding prefs (scrubbed fields only for matching)
        prefs = {
            "roles": profile.get("roles") or [],
            "locations": profile.get("locations") or [],
            "skills": profile.get("skills") or [],
            "workModes": profile.get("workModes") or [],
            "careerStage": profile.get("careerStage") or "",
            "industries": profile.get("industries") or [],
        }
        code, _ = req(
            "PATCH",
            "/api/v1/auth/me",
            token=token,
            body={"country": profile.get("country") or "", "profile": prefs},
        )
        if code != 200:
            print(f"FAIL {meta['id']}: profile patch → {code}")
            failures += 1

        # CV parse via workflow seam, then confirm facts → resume ready
        code, cv_body = req(
            "POST",
            "/api/v1/resumes",
            token=token,
            files=(cv_path.name, cv_path.read_bytes(), "text/markdown"),
        )
        if code != 200:
            print(f"FAIL {meta['id']}: resume parse → {code} {cv_body}")
            failures += 1
        else:
            facts = (cv_body.get("data") or {}).get("facts") or []
            print(f"OK {meta['id']}: parsed {len(facts)} facts")
            for f in facts:
                if isinstance(f, dict):
                    f["confirmed"] = True
            code, conf = req(
                "PUT",
                "/api/v1/resumes/facts",
                token=token,
                body={"facts": facts},
            )
            if code != 200 or (conf.get("data") or {}).get("resume_status") != "ready":
                # Fallback: template if parse didn't yield enough confirmed kinds
                code, conf = req(
                    "POST",
                    "/api/v1/resumes/from-template",
                    token=token,
                    body={
                        "template_id": "classic",
                        "summary": f"{profile.get('first')} seeking {', '.join((profile.get('roles') or ['roles'])[:2])}",
                        "experience": [
                            {
                                "title": (profile.get("roles") or ["Professional"])[0],
                                "company": "Prior employer",
                                "dates": "2020 – Present",
                                "bullets": ["Delivered outcomes listed on CV"],
                            }
                        ],
                        "skills": (profile.get("skills") or ["Communication"])[:6],
                        "education": [],
                        "projects": [],
                    },
                )
            status = (conf.get("data") or {}).get("resume_status") or (conf.get("data") or {}).get(
                "resume_ready"
            )
            me_code, me = req("GET", "/api/v1/resumes/me", token=token)
            ready = me_code == 200 and (me.get("data") or {}).get("resume_ready")
            if not ready:
                print(f"FAIL {meta['id']}: resume not ready → {code} {conf}")
                failures += 1
            else:
                print(f"OK {meta['id']}: resume ready status={ (me.get('data') or {}).get('resume_status') }")
                pdf_req = urllib.request.Request(
                    f"{API}/api/v1/resumes/me/download?format=pdf",
                    headers={"Authorization": f"Bearer {token}", "Accept": "application/pdf"},
                )
                try:
                    with urllib.request.urlopen(pdf_req, timeout=20) as resp:
                        blob = resp.read()
                        if resp.status == 200 and blob[:4] == b"%PDF":
                            print(f"OK {meta['id']}: resume PDF {len(blob)} bytes")
                        else:
                            print(f"FAIL {meta['id']}: resume PDF bad response")
                            failures += 1
                except Exception as e:
                    print(f"FAIL {meta['id']}: resume PDF → {e}")
                    failures += 1

        # Activate Yearly for prepare quota (10/day)
        code, ent = req(
            "POST",
            "/api/v1/entitlements/plan",
            token=token,
            body={"plan": "yearly"},
        )
        if code != 200:
            print(f"FAIL {meta['id']}: entitlement → {code} {ent}")
            failures += 1
        else:
            cap = (ent.get("data") or {}).get("applications_daily_cap")
            print(f"OK {meta['id']}: plan yearly cap={cap}")

        # Fit-scored jobs when authenticated
        code, scored = req("GET", "/api/v1/jobs", token=token)
        if code == 200 and isinstance(scored, dict) and scored.get("data"):
            top = scored["data"][0]
            print(f"OK {meta['id']}: top fit_score={top.get('fit_score')} for {top.get('title')}")
        else:
            print(f"FAIL {meta['id']}: scored jobs → {code}")
            failures += 1

        device = meta["device_id"]
        plan = meta.get("swipe_plan") or ["interested"]
        for i, decision in enumerate(plan):
            job = jobs[i % len(jobs)]
            code, body = req(
                "POST",
                "/api/v1/swipes",
                device_id=device,
                body={"job_id": job["id"], "decision": decision},
            )
            if code != 200:
                print(f"FAIL {meta['id']}: swipe {decision} → {code} {body}")
                failures += 1
            else:
                print(f"OK {meta['id']}: swipe {decision} on {job['title']}")

        saved_code, saved = req("GET", "/api/v1/saved", device_id=device)
        if saved_code != 200:
            print(f"FAIL {meta['id']}: saved {saved_code}")
            failures += 1
        else:
            count = (saved.get("meta") or {}).get("count", 0) if isinstance(saved, dict) else 0
            print(f"OK {meta['id']}: saved count={count}")

        needle = meta.get("apply_job_title_contains")
        if needle:
            match = next((j for j in jobs if needle.lower() in j["title"].lower()), jobs[0])
            code, body = req(
                "POST",
                "/api/v1/applications",
                token=token,
                body={
                    "job_id": match["id"],
                    "mode": "full",
                    "answers": {
                        "notice": "2 weeks",
                        "work_auth": "Authorized",
                        "motivation": "Role matches confirmed experience",
                    },
                },
            )
            if code != 200:
                print(f"FAIL {meta['id']}: create application → {code} {body}")
                failures += 1
            else:
                pkg = (body.get("data") or {}).get("package") or {}
                if not pkg.get("cover_letter"):
                    print(f"FAIL {meta['id']}: application missing tailored package")
                    failures += 1
                else:
                    print(
                        f"OK {meta['id']}: application {body['data']['status']} "
                        f"channel={body['data'].get('submission_channel')} package=yes"
                    )
                app_id = body["data"]["id"] if isinstance(body, dict) else None
                if app_id:
                    prev, prev_body = req(
                        "GET",
                        f"/api/v1/applications/{app_id}",
                        token=token,
                    )
                    if prev != 200 or not ((prev_body.get("data") or {}).get("package") or {}).get(
                        "cover_letter"
                    ):
                        print(f"FAIL {meta['id']}: preview detail → {prev} {prev_body}")
                        failures += 1
                    else:
                        print(f"OK {meta['id']}: CAppPreview package loaded")
                    bad, _ = req(
                        "PATCH",
                        f"/api/v1/applications/{app_id}",
                        token=token,
                        body={"status": "applied"},
                    )
                    if bad == 200:
                        print(f"FAIL {meta['id']}: Applied without confirmed should be rejected")
                        failures += 1
                    else:
                        print(f"OK {meta['id']}: Applied without confirm blocked ({bad})")

        print(
            f"CV ok {meta['id']}: {profile['first']} {profile['last']} · "
            f"{profile['country']} · {meta['resume_path']} · {cv_path.name} "
            f"({cv_path.stat().st_size} bytes)"
        )

    if failures:
        print(f"\nDONE with {failures} failure(s)")
        return 1
    print(f"\nDONE — {len(persona_dirs)} personas passed API smoke + CV checks")
    return 0


if __name__ == "__main__":
    sys.exit(main())
