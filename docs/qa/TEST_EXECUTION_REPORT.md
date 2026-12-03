# Test Execution Report

**Executed:** 2026-12-02  
**Environment:** Docker API `:8000`, Next `:3000`, Expo `:8081` (blank UI)

## Summary counts (live_api_results.jsonl + suites)

| Status | Count |
| --- | --- |
| PASS | 50 (JSONL) + pytest 38 + vitest 18 + personas 5 journeys |
| FAIL | 3 (SEC-03, PYTEST-01, RESUME-08) |
| BLOCKED | 1 (MOB-01 Expo UI) |
| NOT IMPLEMENTED | 7 |
| NOT TESTED | 2 (ONB-02, DISC-08 UI) |

**JSONL cases:** 63  
**Evidence:** `docs/qa/evidence/`

## Batch results

### Batch 1 — Auth / onboarding
- Register/login validation: PASS  
- Password reset / email verify: NOT IMPLEMENTED  
- Profile PATCH: PASS  
- Full Expo onboarding UI: NOT TESTED (blocked)

### Batch 2 — Resume / parse
- Template, upload, size/ext, PDF: PASS  
- Confirm gate: PASS  
- Sofía markdown role extraction: **FAIL P1**  
- Persona smoke CVs: PASS (Sofía uses manual path in smoke)

### Batch 3 — Dashboard / entitlements
- `/auth/me` fields + plan toggle yearly: PASS  
- UI dashboard widgets: BLOCKED

### Batch 4 — Discover / swipe
- Feed, search, swipe, undo, saved, report: PASS  
- Filters: NOT IMPLEMENTED  
- Gesture UI: NOT TESTED

### Batch 5 — Matching
- Scores + factors + persona ranking: PASS  
- Protected scrub in code path: reviewed PASS intent

### Batch 6 — Quick Apply
- Gate without resume: PASS  
- Package create + cover: PASS (after ready)  
- Applied confirm gate: PASS  
- Real ATS submit: not exercised (assisted only)

### Batch 7 — Tracker
- List/detail/status via API + personas: PASS

### Batch 8 — AI assistant
- Career tab stub only: NOT IMPLEMENTED

### Batch 9 — Notifications / subscriptions
- Delivery: NOT IMPLEMENTED  
- Plan API: PASS; store: NOT IMPLEMENTED

### Batch 10 — Responsive / browsers
- Web marketing Chromium via Cursor browser: PASS pages  
- Firefox/WebKit: NOT TESTED  
- Mobile viewports on Expo: BLOCKED

### Batch 11 — Security
- IDOR, unauth, webhook secret, SQLi search: PASS  
- Stored script in name: **FAIL P2**

### Batch 12 — Performance
- Health ~30ms, jobs ~76ms, md parse <30ms: PASS  
- Large PDF OCR / slow network: NOT TESTED

### Batch 13 — E2E personas
- `persona_smoke.py`: **5/5 PASS**

## Suites

| Suite | Result |
| --- | --- |
| pytest | 38 passed, **1 failed** (`test_list_jobs_active_only` with live Typesense) |
| vitest mobile | 18 passed |
| qa_live_api_audit.py | Initial 1 false FAIL (APPLY-02 test order); corrected after ready resume |
| Browser marketing | home, signup, login, pricing, product PASS |

## Screenshots

- `evidence/screenshots/web-home.png`  
- `evidence/screenshots/web-signup.png`  
- `evidence/screenshots/web-login.png`  
- `evidence/screenshots/web-pricing-live.png`  
- `evidence/screenshots/expo-web-blank.png`  
- `web-product.png` (Cursor browser-screenshots; copy if needed)
