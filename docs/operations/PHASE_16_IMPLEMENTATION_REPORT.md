# Phase 16 — Implementation report

**Updated:** 2026-12-02  
**Scope:** Employer interview UX, privacy ops console, mobile session completion  
**AI:** Groq/Qwen **DEFERRED BY FOUNDER** — no key requests, no provider calls  
**Production:** **Not** declared ready. Final independent production audit **not** run.

Baseline: Phase 15 reports (`PHASE_15_IMPLEMENTATION_REPORT.md`, `PHASE_15_REGRESSION_REPORT.md`).

---

## Classification legend

1. **IMPLEMENTED AND TESTED**  
2. **DEPLOYED AND LIVE VERIFIED**  
3. **IMPLEMENTED BUT NOT DEPLOYED**  
4. **EXTERNALLY BLOCKED**  
5. **NOT IMPLEMENTED**  
6. **DEFERRED BY FOUNDER**

---

## Database

| Item | Status |
| --- | --- |
| Pre-0021 backup | `backups/hireasian-pre-0021-20261202T045446Z.dump` · 4 410 553 B · SHA-256 `2e31601dee23bb4c250b918298b328236c16e9124d22b845ec0a42de7e72ff8a` |
| Starting revision | `20261202_0020` |
| Ending revision | **`20261202_0021` (head)** |
| Changes | Additive: `ats_interviews.ends_at`; deletion request `assigned_to`, `reviewer_notes`, `reviewed_by`, `reviewed_at` |
| Destructive ops | **None** |
| Volumes deleted / DB reset | **No** |

Migration applied via Compose API container after backup + image rebuild.

---

## API deployment

| Item | Status |
| --- | --- |
| Rebuild | `docker compose build api` + `up -d --no-deps api` |
| Health | `GET /api/v1/health` → 200 |
| Alembic in container | `20261202_0021 (head)` |
| Frontend / Expo / Redis / Typesense / Postgres / worker | Preserved (web restarted only for local UX verification) |
| Live smoke | Ops deletion queue empty list 200; health 200 |

---

## Feature matrix

| Feature | Classification |
| --- | --- |
| Org-wide interview list API (`GET …/interviews?when=`) | **DEPLOYED AND LIVE VERIFIED** |
| Interview `ends_at` + end-after-start validation | **DEPLOYED AND LIVE VERIFIED** (API tests) |
| Employer interview calendar/list UI | **IMPLEMENTED AND TESTED** (route 200; auth gate redirects unsigned users) |
| ATS schedule/edit/cancel panel | **IMPLEMENTED AND TESTED** |
| Candidate interview-status (no employer notes; no invite claims) | **DEPLOYED AND LIVE VERIFIED** |
| Ops deletion-request queue / assign / decide (no hard delete) | **DEPLOYED AND LIVE VERIFIED** |
| Ops console UI (`/ops`, `/ops/deletion-requests`) | **IMPLEMENTED AND TESTED** (HTTP 200; interactive browser UAT partial after local Next restart) |
| Employer settings export + deletion request UI | **IMPLEMENTED AND TESTED** |
| Mobile secure refresh persistence + single-flight refresh | **IMPLEMENTED AND TESTED** (vitest; SecureStore device paths **not** device-verified) |
| Resend email delivery | **EXTERNALLY BLOCKED** (`RESEND_API_KEY` empty) |
| Google/Outlook calendar sync | **NOT IMPLEMENTED** (by design) |
| Live Groq/Qwen | **DEFERRED BY FOUNDER** |

---

## Honesty notes

- Interview API responses set `invitation_delivery: "not_sent"` and note that calendar invitations are not emailed without a configured provider.
- Ops approve/reject records review state only — **organization rows are not deleted**.
- Mobile web uses `sessionStorage` for tokens (documented); native uses `expo-secure-store`. Tokens are never stored in AsyncStorage.

---

## Remaining blockers / operator actions

1. Configure `RESEND_API_KEY` (+ verified domain) when outbound email is required.  
2. Founder decision to un-defer Groq/Qwen.  
3. Payment provider for real subscriptions.  
4. Native iOS/Android SecureStore device verification (simulators/devices).  
5. Signed-in browser UAT of employer interview calendar + ops decide flow.  

## Recommended next phase

Phase 17: Signed-in employer/ops browser UAT; optional Resend enablement when keyed; native secure-store device check; still no production audit until staging criteria met.
