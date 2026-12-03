# Browser / journey UAT checklist (RB-13 residual)

**Date:** 2026-12-02  
**Purpose:** Close M0-R010 / RB-13 evidence gaps without claiming native store readiness.  
**Environment:** Expo web + Compose API (lab)

## Candidate journey

| Step | Action | Pass criteria | Evidence |
| --- | --- | --- | --- |
| 1 | Welcome → register | Account created; session persists | Screenshot / notes |
| 2 | Onboarding preferences | Completeness cue appears if incomplete | |
| 3 | Resume upload / template + confirm facts | `resume_ready` true | |
| 4 | Discover deck + Filters | Salary-unknown honesty visible | |
| 5 | Job detail match-1.0 | Labelled fit; not hire chance | |
| 6 | JSRI + tailor (optional) | Separate from match-1.0 | |
| 7 | Mock interview (text) | 402 without plan; practice with plan | |
| 8 | Prepare application | Paywall honesty if no plan | |
| 9 | Applications tracker | Unconfirmed banner; never auto-Applied | |
| 10 | Settings export / privacy | Toggles persist | |
| 11 | Autonomous consent + campaigns | Bearer required; sandbox only | |
| 12 | Notifications prefs | Email/push “not delivered yet” | |

## Employer journey (web)

| Step | Action | Pass criteria |
| --- | --- | --- |
| 1 | Register / login | Org created |
| 2 | Publish job | Appears in list |
| 3 | Pipeline / ATS | Stage moves |
| 4 | Messages | Email channel shows queued not sent |
| 5 | Analytics card | Null-safe rates |

## Optional automation

- Playwright: `apps/web/tests/employer-smoke.spec.ts` (skips without server)  
- Full candidate Playwright: **not required** for this checklist; manual Expo web is acceptable for closed beta.

## Sign-off

| Role | Date | Result |
| --- | --- | --- |
| | | Pass / Fail / Blocked |

**Native iOS/Android** remains **BLOCKED** until device tooling (M0-R070).
