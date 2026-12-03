# Phase 22 — Repository Baseline

**Date:** 2026-12-02  
**Mode:** Inspect-only before Phase 22 implementation  
**Branch:** `main`  
**Working tree:** Dirty — large uncommitted product surface (Phases ~9–21). **Preserve all unrelated/uncommitted work; additive Phase 22 changes only.**

---

## 1. Git / working tree

| Item | Value |
| --- | --- |
| Current branch | `main` |
| Tracked modifications | ~36 files (mobile discover/onboarding, API jobs/swipes/main, ingestion, compose, locks) |
| Untracked | Majority of product: employer web, autonomous apply modules, migrations 0003–0022, audit docs, mobile apply/settings/resume, tests, etc. |
| Risk | Do **not** reset, clean, or force-checkout. Do not overwrite unrelated files. |

Post-audit artifacts already present (untracked): `docs/audit/HIREASIAN_*.md` (6 files).

---

## 2. Services & ports (Compose, observed)

| Service | Status | Ports |
| --- | --- | --- |
| `api` | Up, healthy | `8000` |
| `worker` | Up | (internal 8000) |
| `postgres` | Up, healthy | `5432` |
| `redis` | Up, healthy | `6379` |
| `typesense` | Up | `8108` |
| `web` / `mobile` | Not in `compose ps` (profiles) | — |

Health: `GET /api/v1/health` → `{"status":"ok","service":"api","version":"0.1.0"}`.

---

## 3. Database migration head

| Item | Value |
| --- | --- |
| Alembic current (Compose API) | **`20261202_0022` (head)** |
| Next forward revision if needed | `20261202_0023_*` (additive only) |
| Phase 21 tables | `autonomous_apply_consents`, `application_campaigns`, `application_attempts` + application/candidate columns |

---

## 4. Live inventory (SELECT-only, verify audit)

| Metric | Value |
| --- | --- |
| Active jobs | **1619** |
| Employer-owned active | **1** |
| Verified orgs | **1** |

Matches audit baseline; do not invent corridor improvement via data mutation.

---

## 5. Candidate mobile routes (Expo Router)

| Route | Role |
| --- | --- |
| `/`, `/welcome`, `/onboarding/[step]` | Entry / onboarding |
| `/(tabs)/discover`, `saved`, `applications`, `career`, `profile` | Main tabs |
| `/job/[id]`, `/job/closed`, `/job/report` | Job detail |
| `/apply/*`, `/application/[id]` | Assisted apply + tracker detail |
| `/resume/*`, `/paywall`, `/settings`, `/notifications*` | Profile stack |
| `/session-expired` | Auth expiry |

**Autonomous UX gap (confirmed):** `rg autonomous` under `apps/mobile` → **only** status labels in `lib/applications/tracker.ts`. No consent/queue screens. Settings has local AI toggle / export dead-end.

Design system: `@hireasian/tokens` (`colors`, `space`, `radius`, `fontSize`); design handoff in `design/`.

---

## 6. Autonomous apply API (Phase 21, present)

Prefix: `/api/v1/autonomous-apply`

| Method | Path |
| --- | --- |
| GET | `/capabilities` (public) |
| GET/PUT | `/consent` |
| POST | `/consent/revoke` |
| PUT | `/preferences` |
| POST | `/pause`, `/resume`, `/cancel-pending` |
| GET | `/queue` |
| POST | `/applications/{id}/process`, `/retry` |
| GET | `/eligibility/{job_id}` |
| GET/POST | `/campaigns` |

Capabilities live probe: adapters `hireasian_inplatform`, `greenhouse`, `lever`, `browser_permitted`.

Swipe hook: `POST /api/v1/swipes` may return `autonomous_apply` when `Candidate.application_mode==autonomous` and `auth_sub==device_id`.

---

## 7. Application / ATS models & states

- `Application` — unique `(device_id, job_id)`; modes assisted/autonomous; `snapshot`/`execution`/`policy_result`; evidence fields.
- Statuses include Phase 21 set: `queued`, `preparing`, `submitting`, `submitted_unconfirmed`, `applied`, `needs_candidate_review`, `requires_human`, `blocked_by_provider`, `duplicate_prevented`, `failed_retryable`, `failed_permanent`, `cancelled`, `revoked`, plus assisted legacy.
- **Gap:** no dedicated `submission_unknown` status name (ambiguous timeout partially mapped to `failed_retryable` + retrieve-before-retry).
- `AtsApplication` — employer ATS; linked by in-platform adapter.
- Consent re-check exists at `process_application` start; must harden **immediately before** `adapter.submit`.

---

## 8. Phase 21 tests

| File | Role |
| --- | --- |
| `services/api/tests/test_phase21_autonomous_apply.py` | Consent, swipe enqueue, in-platform E2E, duplicates, revoke, fixtures, campaigns |

Historical report: 11 passed. **Re-run required** after Phase 22 changes. CI: **none** (no `.github/workflows`).

---

## 9. Known Phase 22 gaps vs brief (from inspection)

| Gap | Evidence |
| --- | --- |
| Mobile consent / queue UX | Missing routes |
| Bearer required for autonomous enqueue | Swipe uses device_id match only |
| Uncertain outcome status | No `submission_unknown` |
| Consent re-check at submit boundary | Only at process start |
| Salary floor vs missing salary | Policy uses salary_min when present; need explicit “missing ≠ satisfy floor” |
| Campaign UI | Backend CRUD only; no mobile |
| Corridor inventory API/report | Ops docs exist; need refreshable report endpoint/script |
| CI | Absent |
| External adapter | Still BLOCKED without credentials — **do not activate** |

---

## 10. Stop conditions check

| Condition | Status |
| --- | --- |
| Destructive migration needed? | **No** for planned work |
| Phase 21 conflict? | Extend, don’t replace |
| Unexpected user changes? | Large dirty tree — **preserve**; additive edits only |
| Unauthorised provider access? | External adapters remain blocked |
| Real email/apply in tests? | Forbidden; mocks only |
| Security weaken? | Forbidden |

**Baseline complete. Proceed to STEP 2 plan, then P0 implementation without resetting the tree.**
