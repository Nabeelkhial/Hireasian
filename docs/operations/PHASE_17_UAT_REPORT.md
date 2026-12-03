# Phase 17 — Signed-in UAT report

**Updated:** 2026-12-02  
**Scope:** Verification-first authenticated journeys against the Phase 16 deployment  
**AI:** Groq/Qwen **DEFERRED BY FOUNDER** — no credentials requested, no provider calls  
**Production:** Final independent production audit **not** run. Production readiness **not** declared.

Baseline: Phase 16 reports + Alembic **`20261202_0021`**.

## Classification legend

| Label | Meaning |
| --- | --- |
| PASS | Journey verified with evidence |
| FAIL | Journey attempted and failed |
| PARTIAL | Some steps verified; gaps remain |
| BLOCKED | External dependency prevents verification |
| NOT DEVICE VERIFIED | Code/tests exist; no simulator/device run |

---

## Phase 0 — Pre-flight

| Check | Result |
| --- | --- |
| API health `GET /api/v1/health` | **PASS** — HTTP 200, `status=ok` |
| Compose services | API (healthy), Postgres, Redis, Typesense, worker — up |
| Alembic head | **`20261202_0021`** |
| Employer web `:3000` | Restored for UAT; `/employer/login`, `/employer/interviews`, `/ops` HTTP 200 during browser pass |
| Expo `:8081` | HTTP 200 (Metro/Expo web) |
| Designated fixtures | Synthetic `.example.com` only — `docs/operations/evidence/phase17_test_accounts.json` |
| Interviews present | Yes (scheduled + cancelled UAT records) |
| Deletion requests | `organization_deletion_requests` — approved UAT row retained (no hard delete) |
| Pre-0021 backup | `backups/hireasian-pre-0021-20261202T045446Z.dump` · SHA-256 `2e31601dee23bb4c250b918298b328236c16e9124d22b845ec0a42de7e72ff8a` |

**Accounts used:** `p17-emp-87797@example.com`, `p17-cand-87797@example.com`, `p17-other-87797@example.com`, `p17-oc3-87797@example.com`, ops token from `.env.docker`.

---

## Phase 1 — Employer interview UAT (browser)

**Method:** Playwright Chromium (headless), signed-in UI — not HTTP-only.  
**Evidence:** `docs/operations/evidence/phase17_browser_uat.json` · **18 PASS / 0 FAIL**  
**Screenshots:** `docs/operations/evidence/p17_*.png`

| Step | Result | Notes |
| --- | --- | --- |
| Login | **PASS** | Landed on `/employer` as `p17-emp-87797@example.com` |
| Open interview calendar | **PASS** | `/employer/interviews` — Upcoming/Past/All; honest “no Google/Outlook; invitations not emailed” copy |
| List interviews | **PASS** | List + empty/list states covered |
| Open interview details (ATS) | **PASS** | `/employer/ats/{ats_id}` interviews section |
| Schedule against test application | **PASS** | Start/end + `America/New_York` (DST-adjacent `2026-03-08`) |
| Validation | **PASS** | Schedule button disabled without start |
| Edit interview | **PASS** | Save changes via Edit form |
| Cancel interview | **PASS** | Confirm dialog; status `cancelled` |
| History / status | **PASS** | Calendar + ATS show scheduled/cancelled |
| Cross-org isolation | **PASS** | Other org sees **Application not found** (`p17_cross_org_denied.png`) |
| No false invitation delivery | **PASS** | UI: “in-app record only” / no “invitation sent” claims |

**Overall Phase 1:** **PASS**

---

## Phase 2 — Candidate interview visibility

**Method:** Authenticated API (`GET /api/v1/applications/{id}/interview-status`). No dedicated candidate interview web screen in this stack.

| Check | Result | Evidence |
| --- | --- | --- |
| Scheduled interview visible | **PASS** | `has_interview=true`; status `scheduled` present |
| Date/time + timezone | **PASS** | `Asia/Singapore`, `America/New_York`, `Asia/Karachi` returned on records |
| Updated / cancelled reflected | **PASS** | Cancelled browser DST record + prior cancelled rows visible as `cancelled` |
| Employer notes private | **PASS** | Candidate payload `notes: null` for all rows |
| Other candidate denied | **PASS** | `p17-oc3-…` → HTTP 404 Application not found |
| Invitation delivery honesty | **PASS** | `invitation_delivery: not_sent` |

Evidence: `phase17_candidate_uat.json`, `phase17_candidate_visibility_recheck.json`.

**Overall Phase 2:** **PASS** (API surface; no candidate mobile interview UI journey)

---

## Phase 3 — Ops deletion console

| Check | Result | Notes |
| --- | --- | --- |
| Queue listing (browser) | **PASS** | `/ops/deletion-requests` with ops token |
| Honest no hard-delete copy | **PASS** | Visible on queue page |
| Approved filter / history | **PASS** | Approved Phase17 org row with assignee `p17-reviewer` |
| Anonymous / no token | **PASS** | Browser: “Ops token required…”; API earlier 401 |
| Candidate / ordinary employer ops API | **PASS** | Prior API UAT: 401 |
| Assign → approve (no hard delete) | **PASS** | API UAT: `org_deleted: false`, status `approved` |
| Short reason validation | **PASS** | API 422 |
| Duplicate decision prevention | **PASS** | API 422 |
| Irreversible deletion executed | **Not done** (forbidden for UAT) |

Browser evidence: `p17_ops_deletion_requests.png`, `p17_ops_no_token.png`.  
API evidence: `phase17_api_uat.json` (ops steps).

**Overall Phase 3:** **PASS** (approval is review-only; no destructive wipe)

---

## Phase 4 — Mobile session verification

| Check | Result |
| --- | --- |
| Mobile vitest | **PASS** — **21 passed** |
| Mobile typecheck | **PASS** — exit 0 |
| Auth refresh unit coverage | **PASS** — `lib/auth-refresh.test.ts` |
| iOS Simulator | Unavailable (`simctl` missing; Command Line Tools only) |
| Android emulator / `adb` | Unavailable |
| Native SecureStore force-close / restore / logout / revoke | **NOT DEVICE VERIFIED** |

**Overall Phase 4:** **NOT DEVICE VERIFIED** for native SecureStore; unit/typecheck **PASS**.

---

## Phase 5 — Resend conditional check

| Check | Result |
| --- | --- |
| `RESEND_API_KEY` in `.env.docker` | Empty / unset |
| Live email delivery | **Skipped** |
| Integration status | **BLOCKED** (externally — no key; credentials not requested) |

No delivery claimed. No provider calls made.

---

## Summary matrix

| Area | Classification |
| --- | --- |
| Employer interview browser UAT | **PASS** |
| Candidate interview visibility | **PASS** |
| Ops deletion console | **PASS** |
| Mobile native SecureStore | **NOT DEVICE VERIFIED** |
| Resend email | **BLOCKED** |
| AI | **DEFERRED BY FOUNDER** |

## Remaining external blockers

1. **Resend** — API key absent; email delivery unverified.  
2. **Native SecureStore** — needs iOS Simulator (full Xcode) or Android emulator/device.  
3. **Calendar providers** — Google/Outlook sync intentionally absent; invitations remain in-app only.

## Explicit non-claims

- Not production-ready.  
- Final production audit not performed.  
- No AI provider activity.  
- No payment processing.  
- No hard organization deletion executed.
