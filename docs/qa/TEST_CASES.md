# Test Cases

Machine-readable results: `docs/qa/evidence/live_api_results.jsonl`

Each case: **ID · Module · Preconditions · Steps · Expected · Actual · Status · Severity**

## Authentication

| ID | Steps (abbrev) | Expected | Actual | Status | Sev |
| --- | --- | --- | --- | --- | --- |
| AUTH-01 | Register or login valid | Token | 200 token | PASS | |
| AUTH-02 | Register invalid email | 4xx | 422 | PASS | |
| AUTH-03 | Short password | 4xx | 422 | PASS | |
| AUTH-04 | Duplicate email | 409 | 409 | PASS | |
| AUTH-05 | Wrong password | 401 | 401 | PASS | |
| AUTH-06 | Unknown email | 401 | 401 | PASS | |
| AUTH-07 | GET /auth/me no token | 401 | 401 | PASS | |
| AUTH-08 | Password reset | Endpoints exist | None | NOT IMPLEMENTED | |
| AUTH-09 | Email verification | Endpoints exist | None | NOT IMPLEMENTED | |
| AUTH-10 | GET /auth/me with token | Candidate email | Match | PASS | |

## Onboarding / profile

| ID | Steps | Expected | Actual | Status |
| --- | --- | --- | --- | --- |
| ONB-01 | PATCH country | Persists | Singapore | PASS |
| ONB-02 | Full 12-step Expo UI | Completes | Expo blank | NOT TESTED |

## Discover / saved

| ID | Steps | Expected | Actual | Status |
| --- | --- | --- | --- | --- |
| DISC-01 | GET /jobs | Non-empty | n=3 | PASS |
| DISC-02 | GET /jobs?q= | Search OK | typesense | PASS |
| DISC-03 | Advanced filters | Params work | None beyond q | NOT IMPLEMENTED |
| DISC-04 | Job detail | 200 | 200 | PASS |
| DISC-05 | Swipe interested | 200 | 200 | PASS |
| DISC-06 | Undo swipe | undone=true | true | PASS |
| DISC-07 | Report job | 200 | 200 | PASS |
| DISC-08 | UI swipe gestures | Work | Expo blank | NOT TESTED |
| SAVE-01 | GET /saved after interest | count≥1 | 1 | PASS |

## Resume

| ID | Steps | Expected | Actual | Status | Sev |
| --- | --- | --- | --- | --- | --- |
| RESUME-01 | from-template | ready=true | true | PASS | |
| RESUME-02 | Upload md | facts extracted | 5+ | PASS | |
| RESUME-03 | >5MB upload | too_large | 422 | PASS | |
| RESUME-04 | .exe | 422 | 422 | PASS | |
| RESUME-05 | PDF download | %PDF | 940B PDF | PASS | |
| RESUME-06 | Upload→draft until confirm | Gate | Confirmed | PASS | |
| RESUME-07 | Persona CVs | Ready journeys | 5 smoke OK | PASS | |
| RESUME-08 | Sofía CV role extraction | Roles parsed | No roles; draft | FAIL | P1 |

## Apply / tracker

| ID | Steps | Expected | Actual | Status |
| --- | --- | --- | --- | --- |
| APPLY-01 | Prepare without resume | Gate message | 422 resume | PASS |
| APPLY-02 | Prepare with ready resume | Package+cover | 200 cover | PASS |
| APPLY-03 | GET application detail | Package | Loaded | PASS |
| APPLY-04 | PATCH Applied w/o confirm | 422 | 422 | PASS |
| APPLY-05 | Confirmed Applied | 200 | Verified | PASS |
| APPLY-06 | Webhook no secret | 401 | 401 | PASS |
| APPLY-07 | Duplicate prepare | Same id | Same id | PASS |

## Billing / AI / notifications

| ID | Status |
| --- | --- |
| PAY-01 Activate yearly via API | PASS |
| PAY-02 RevenueCat store payments | NOT IMPLEMENTED |
| AI-01 Career chat API | NOT IMPLEMENTED |
| NOTIF-01 Push/email delivery | NOT IMPLEMENTED |

## Settings / security / matching / ops

| ID | Status | Notes |
| --- | --- | --- |
| SET-01 Export | PASS | |
| SET-02 Delete confirm word | PASS | requires DELETE |
| SET-03 Soft-delete | PASS | |
| SET-04 Deleted session | PASS | 401 |
| SEC-01 IDOR application | PASS | 404 |
| SEC-02 SQLi search | PASS | n=0 |
| SEC-03 Stored HTML in name | FAIL P2 | stores `<script>` |
| SEC-04 Webhook secret | PASS | |
| MATCH-01 Fit score | PASS | e.g. 63 |
| MATCH-02 Fit factors | PASS | n=5 |
| MATCH-03 Persona scores | PASS | PM 96, designer 78 |
| OPS-01 Stack | PASS | |
| PYTEST-01 Suite green | FAIL P2 | 1 Typesense flake |
| E2E-01 Persona smoke | PASS | 5/5 |
| WEB-01..03 Marketing | PASS / NOT IMPLEMENTED web auth |
| MOB-01 Expo interactive | BLOCKED P1 | blank |
| MOB-02 Vitest | PASS | 18/18 |
| PERF-01..03 | PASS | see PERFORMANCE_REPORT |
