# Remediation Report

**Date:** 2026-12-02  
**Agent:** Lead Engineering Remediation  
**Prior verdict:** NOT PRODUCTION READY (`docs/qa/PRODUCTION_READINESS.md`)  
**Evidence:** `docs/qa/evidence/remediation/`

---

## RESUME-08 — Markdown CV misses `###` employment roles (P1)

### Original defect
Uploading `fixtures/personas/sofia-reyes/cv.md` produced only `{contact, degree, skill}` facts. After confirming facts, `resume_status` stayed `draft` (no role → `has_enough_confirmed_facts` false).

### Root cause
`parse_resume_text` in `services/api/app/services/resume_parse.py`:

1. Skipped **every** line starting with `#`, including `### Product Operations Intern — Island Cart (Manila)`.
2. Only treated same-line `20xx – 20xx|Present` as roles, so `Jan 2024 – Jun 2024` and year-only `2023` never counted.

### Fix implemented
Section-aware markdown parse:

- Strip heading markers instead of dropping heading lines.
- Under Experience, treat `###` / title lines as roles; attach following date lines (including month-year ranges and year-only).
- Capture bullets as `experience` facts.
- Preserve skill hints, contact regex, and non-hallucinating behavior.

### Files modified
- `services/api/app/services/resume_parse.py`
- `services/api/tests/test_resume_parse_markdown.py` **(new)**
- `fixtures/personas/sofia-reyes/ground_truth_parse.json` **(new)**

### Regression tests
- `test_sofia_markdown_extracts_h3_roles_and_bullets`
- `test_sofia_does_not_hallucinate_employers`
- Parametrized persona CVs (5) require ≥2 confirmed roles
- Same-line role + month-year date line cases

### Test results
```
tests/test_resume_parse_markdown.py — 9 passed
Host parse after fix: roles =
  Product Operations Intern — Island Cart (Manila) · Jan 2024 – Jun 2024
  Campus Ambassador — Local fintech meetup · 2023
Evidence: docs/qa/evidence/remediation/resume08_after_parse.json
```

### Remaining risks
- Scanned PDFs / complex DOCX layout still out of scope.

### Status
**FIXED** — unit regressions PASS; live Docker `:8000` post-rebuild PASS  
(`docs/qa/evidence/remediation/post_rebuild_verification.json`: Sofía roles extracted, `resume_status=ready`).

---

## MOB-01 — Blank Expo web candidate UI (P1)

### Original defect
`http://127.0.0.1:8081/` returned HTTP 200 with empty accessibility tree / blank (or bare “index”) shell during QA automation.

### Root cause
1. Cold-start race: root layout waits on fonts + session hydrate; index used only `<Redirect href="/welcome" />`, which can leave a headered blank `index` shell on web before navigation.
2. Early automation snapped before Metro/JS finished; Metro itself was healthy (`packager-status:running`, bundle 200).

### Fix implemented
- `unstable_settings.initialRouteName = "welcome"`
- Explicit `Stack.Screen name="index" options={{ headerShown: false }}`
- Index uses `router.replace("/welcome")` + paper loading shell + `<Redirect>`

### Files modified
- `apps/mobile/app/index.tsx`
- `apps/mobile/app/_layout.tsx`

### Verification (browser)
| Check | Result |
| --- | --- |
| `/welcome` renders HireAsian + Get started | PASS |
| `/` redirects to `/welcome` with content (after ~3s) | PASS |
| Onboarding step 1 form (name/email/country/consent) | PASS |
| Onboarding step 2 resume choice | PASS |
| `/applications` empty state + tab bar | PASS |
| Discover (unauthenticated) | Shows auth CTA / tabs (expected) |

Screenshots: `docs/qa/evidence/remediation/screenshots/mob01-*.png`  
Before: `docs/qa/evidence/screenshots/expo-web-blank.png`

### Remaining risks
- First paint can still be empty for 1–3s while fonts hydrate — automation must wait.
- RN-web a11y tree often empty even when UI is visible; use CDP/`innerText` or screenshots.
- Full authenticated swipe/apply UI still needs a completed onboarding + API session (partially exercised).

### Status
**FIXED** for blank root shell; candidate UI restored for welcome/onboarding/applications shells.

---

## SEC-03 — Raw `<script>` stored in profile name (P2)

### Original defect
`PATCH /auth/me` with `first=<script>alert(1)</script>` returned 200 and persisted markup.

### Root cause
No server-side plain-text validation on register/patch name fields.

### Fix implemented
`sanitize_plain_text` rejects HTML/script-ish input (`<>`, `javascript:`, control chars) with **422**; unicode names (e.g. Sofía) allowed.

Applied to register `first`/`last` and patch `first`/`last`/`country`/`phone`/stringy `profile.*`.

### Files modified
- `services/api/app/modules/profile/sanitize.py` **(new)**
- `services/api/app/api/v1/auth.py`
- `services/api/tests/test_profile_sanitize.py` **(new)**

### Test results
```
tests/test_profile_sanitize.py — 2 passed
```

### Remaining risks
- Nested HTML inside non-string profile structures not deeply walked.

### Status
**FIXED** — unit regressions PASS; live Docker `:8000` post-rebuild PASS  
(`script` → 422; unicode `Sofía` → 200).

---

## PYTEST-01 — `test_list_jobs_active_only` fails with live Typesense (P2)

### Original defect
With `TYPESENSE_ENABLED` pointing at a live index, SQLite-seeded jobs never appear in Typesense IDs → `meta.count == 0`.

### Root cause
Jobs list prefers Typesense `q=*` when the client is up; unit tests seed only SQLite.

### Fix implemented
Force `TYPESENSE_ENABLED=0` and clear module Typesense client cache in `test_jobs_list.py` helpers; assert `search_backend == "postgres"`.

### Files modified
- `services/api/tests/test_jobs_list.py`

### Test results
```
tests/test_jobs_list.py — 2 passed
Full API suite: 50 passed
```

### Status
**FIXED**

---

## Regression suite summary (post-fix)

| Suite | Result |
| --- | --- |
| `pytest` (services/api) | **50 passed** |
| Focused resume/sanitize/jobs | **13 passed** |
| Mobile vitest | **18 passed** |
| `scripts/persona_smoke.py` vs Docker `:8000` | **5/5** (Sofía still on manual path in smoke) |
| `scripts/qa_live_api_audit.py` vs Docker `:8000` | **38 PASS / 6 NOT IMPLEMENTED** |

## Post-rebuild verification (2026-12-02)

Operator rebuilt `api` + `worker`; containers healthy. Live checks against `:8000`:

| Check | Result |
| --- | --- |
| Health / Typesense stack | ok / typesense_up |
| RESUME-08 Sofía upload | **PASS** — roles include Island Cart + Campus Ambassador; status `ready` |
| SEC-03 script in `first` | **PASS** — 422 plain-text rejection; Sofía unicode OK |
| Focused pytest | 13 passed |
| `qa_live_api_audit.py` | 38 PASS / 6 NOT IMPLEMENTED |

Evidence: `docs/qa/evidence/remediation/post_rebuild_verification.json`

## Unresolved blockers

1. Agent still cannot drive Docker CLI (`docker.sock` denied) — rebuild must stay operator-run.
2. Product gaps from original audit (password reset, RevenueCat, career chat, notifications) **unchanged** — out of defect remediation scope.

## Production readiness impact

P1/P2 audit defects are fixed in code **and** verified on the rebuilt Docker API.  
Overall product readiness remains limited by unimplemented monetization/auth-recovery features from the original audit — not by these four defects.
