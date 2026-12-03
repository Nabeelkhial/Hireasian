# Non-AI product completion audit

**Date:** 2026-12-02  
**Scope:** HireAsian monorepo completion without live Groq/Qwen activation  
**Method:** Code + pytest evidence + running Compose inspection. Documents are **not** treated as proof of completion.  
**AI policy:** `GROQ_API_KEY` empty by founder decision — **DEFERRED BY FOUNDER**. No key requests; no provider calls.

Classification legend:

1. **IMPLEMENTED AND TESTED** — code + automated tests (and/or recorded live API evidence)
2. **IMPLEMENTED BUT NOT LIVE VERIFIED** — code exists; limited or no browser/staging verification
3. **EXTERNALLY BLOCKED** — interface present; needs credentials/operator outside engineering
4. **NOT IMPLEMENTED** — no usable product path
5. **DEFERRED BY FOUNDER** — consciously postponed (AI activation)
6. **PARTIAL** — incomplete path (API without UI, or UI without persistence)

---

## 0. Environment snapshot

| Item | Evidence |
| --- | --- |
| Git branch | `main` (dirty working tree; many uncommitted Phase workstreams) |
| Compose services | `postgres`, `redis`, `typesense`, `api`, `worker` |
| Running | All up; `api` healthy (`GET /api/v1/health` → 200) |
| Web `:3000` / Expo `:8081` | HTTP 200 (left running; not restarted) |
| API pytest | **133** tests collected under `services/api/tests/` (26 modules) |
| Frontend tests | Mobile: 3 unit files; web: **0** `*.test.*` |
| `GROQ_API_KEY` | **EMPTY** — DEFERRED BY FOUNDER |
| `RESEND_API_KEY` | **EMPTY** — EXTERNALLY BLOCKED for delivery |
| Stripe / RevenueCat secrets | **MISSING** — EXTERNALLY BLOCKED for real payments |
| Offline AI eval snapshot | Preserved; must not be overwritten |
| Phase 12 report | **Missing** (`docs/**/PHASE_12*` = 0 files) |

Prior docs consulted (not treated as sole proof): Phase 10 baseline, Phase 11 pilot results, Phase 13/14 AI reports, marketplace/ops runbooks, QA inventory.

---

## 1. Prior phase honesty check

| Phase | Docs claim | Code-backed reality |
| --- | --- | --- |
| 10 Marketplace baseline | Measured Compose counts; no real traction | **Accurate** — test `@example.com` data; 0 verified orgs / 0 published employer jobs at measurement time |
| 11 Pilot | Pre-pilot; no real PK/GCC orgs | **Accurate** — API surface yes; real demand/supply no |
| 13 AI | Groq integration implemented; live smoke had prior exposure | Provider code + mocks tested; live activation **DEFERRED BY FOUNDER** now |
| 14 AI harden | Offline 32/40 keyword; UI offline; key BLOCKED | Host intent fixes pytest-green; Docker image may lag until rebuild — **non-AI completion must not wait** |
| 12 | — | **No implementation report found** |

---

## 2. Authentication and account security

| Requirement | Status | Evidence / gap |
| --- | --- | --- |
| Candidate register/login | **IMPLEMENTED AND TESTED** | `api/v1/auth.py`; `test_auth_entitlements.py` |
| Employer register/login | **IMPLEMENTED AND TESTED** | `api/v1/employer.py`; employer platform/phase9 tests |
| Password hashing (bcrypt) | **IMPLEMENTED AND TESTED** | `app/auth.py` |
| Password reset | **NOT IMPLEMENTED** | No forgot/reset routes; QA AUTH-08 |
| Email verification | **NOT IMPLEMENTED** | No verify fields/endpoints |
| JWT access sessions | **PARTIAL** | 14-day HS256 access token; **no refresh / server revoke** |
| Soft-delete blocks access | **IMPLEMENTED AND TESTED** | `get_current_candidate`; purge ops |
| Candidate login rate limit | **NOT IMPLEMENTED** | Employer auth limited; candidate not |
| Employer auth rate limit | **IMPLEMENTED** (code); **PARTIAL** tests | Limiter exists; suites often disable via env |
| Org RBAC + invites expire/revoke | **IMPLEMENTED AND TESTED** | permissions + invite tests |
| Invite accept UX | **PARTIAL** | API accept exists; **no web accept landing page** |
| Candidate delete + export | **IMPLEMENTED AND TESTED** | `/auth/me/delete`, `/export`; `test_finish_gaps.py` |
| Employer delete/export | **NOT IMPLEMENTED** | — |
| Cross-org / IDOR isolation | **IMPLEMENTED AND TESTED** | phase9 / phase14 / QA SEC suites |
| Candidate vs employer token separation | **IMPLEMENTED AND TESTED** | employer platform tests |

---

## 3. Candidate workflows

| Requirement | Status | Notes |
| --- | --- | --- |
| Onboarding (mobile) | **IMPLEMENTED BUT NOT LIVE VERIFIED** | Full step flow; weak mobile test coverage |
| Profile edit after onboarding | **PARTIAL** | Finish patches `/auth/me`; limited re-edit UX |
| Resume upload/parse/replace | **IMPLEMENTED AND TESTED** | `resumes.py` + workflow tests; OCR scanned PDFs later |
| Resume delete-only | **NOT IMPLEMENTED** | Account purge only |
| Discover feed + swipe/save/apply | **IMPLEMENTED AND TESTED** (API); mobile **NOT LIVE VERIFIED** | Usable without AI |
| Discover filters UI | **PARTIAL** | API filters exist; mobile does not pass them |
| Fit explanations | **IMPLEMENTED AND TESTED** | match-1.0; richer `/match` underused by mobile detail |
| Applications tracker | **IMPLEMENTED AND TESTED** | Applied requires confirmation |
| Talent discoverability opt-in | **PARTIAL** | API + tests; **mobile toggle not wired to API** |
| Notifications inbox | **NOT IMPLEMENTED** | Hard-coded SAMPLE UI |
| Push permissions | **PARTIAL** | AsyncStorage only; Expo Push not wired |
| Paywall | **PARTIAL** / **EXTERNALLY BLOCKED** | QA plan toggle; no RevenueCat/IAP |
| Career assistant offline | **IMPLEMENTED AND TESTED** | Deterministic provider; AI enrich deferred |
| Web candidate auth | **NOT IMPLEMENTED** | Signup/login redirect to Expo |

**Verdict:** Marketplace loop usable **without live AI** on mobile + API. Gaps are auth recovery, filters UI, privacy wiring, notifications, real billing.

---

## 4. Employer workflows

| Requirement | Status | Notes |
| --- | --- | --- |
| Register / org create | **IMPLEMENTED AND TESTED** | Web + API |
| Verification workflow | **IMPLEMENTED AND TESTED** (API); **PARTIAL** product | Publish gated; **ops token** approves — EXTERNALLY BLOCKED operator |
| Team invites / RBAC | **IMPLEMENTED AND TESTED**; invite accept UX **PARTIAL** | Token shown on team page |
| Job lifecycle | **IMPLEMENTED AND TESTED** | draft/publish/pause/close/reopen/duplicate |
| Pipeline / ATS / notes / tags | **IMPLEMENTED AND TESTED** | Web ATS detail |
| Shortlist / reject | **IMPLEMENTED AND TESTED** | Stage moves + marketplace events |
| Interview scheduling | **PARTIAL** | Stage `interview` only — no calendar |
| Talent discovery | **IMPLEMENTED AND TESTED** | Opt-in gated |
| Analytics | **IMPLEMENTED AND TESTED** | Org analytics + weekly report builders |
| Settings | **IMPLEMENTED BUT NOT LIVE VERIFIED** | — |
| Billing UI | **NOT IMPLEMENTED** | EmptyState placeholder |
| Recruiter assistant offline | **IMPLEMENTED AND TESTED** | Degrades without Groq |
| Hiring agents UI | **NOT IMPLEMENTED** | API creates inactive agents only |
| Employer messages delivery | **EXTERNALLY BLOCKED** | Queued; Resend empty |

---

## 5. Communications

| Requirement | Status | Notes |
| --- | --- | --- |
| Outbox event queue | **IMPLEMENTED AND TESTED** | Durable; not email worker |
| Resend client | **EXTERNALLY BLOCKED** | Honest `blocked` without key |
| Application confirm webhook | **IMPLEMENTED AND TESTED** | Inbound email → Applied |
| In-app candidate notifications | **NOT IMPLEMENTED** | SAMPLE data |
| Preference model (server) | **NOT IMPLEMENTED** | Client AsyncStorage only |
| Templates + audit trail | **PARTIAL** | Invite/application helpers; delivery status blocked/queued |

---

## 6. Billing readiness

| Requirement | Status | Notes |
| --- | --- | --- |
| Candidate plans / entitlement gates | **IMPLEMENTED AND TESTED** | Caps + prepare-application gating |
| QA plan activation | **IMPLEMENTED AND TESTED** | Must not be mistaken for paid |
| Stripe / RevenueCat / webhooks | **NOT IMPLEMENTED** / **EXTERNALLY BLOCKED** | No payment secrets |
| Employer subscriptions | **NOT IMPLEMENTED** | Billing page placeholder |
| Honest non-payment | **IMPLEMENTED** | No fake paid claims in code path when keys absent |

---

## 7. Marketplace analytics

| Requirement | Status | Notes |
| --- | --- | --- |
| Weekly marketplace report | **IMPLEMENTED AND TESTED** | `modules/marketplace/weekly_report.py`; Phase 10/11 honesty |
| Funnel / activation modules | **IMPLEMENTED AND TESTED** | marketplace events taxonomy |
| PostHog / client analytics sink | **EXTERNALLY BLOCKED** / stub | `capture()` logger; no PostHog key |
| Test vs real separation | **IMPLEMENTED** (heuristics) | `@example.com` classified test in pilot docs |
| Traction claims | **N/A** | Must remain evidence-based; Phase 11 = no real traction |

---

## 8. Privacy and data governance

| Requirement | Status | Notes |
| --- | --- | --- |
| Discoverability default off | **IMPLEMENTED AND TESTED** | Opt-in |
| Resume unlock on apply | **IMPLEMENTED AND TESTED** | Cross-org privacy tests |
| Contact hidden in talent | **IMPLEMENTED AND TESTED** | — |
| Candidate export/delete | **IMPLEMENTED AND TESTED** | — |
| Employer export/delete | **NOT IMPLEMENTED** | — |
| Org audit log | **IMPLEMENTED BUT NOT LIVE VERIFIED** | API + notifications UI merge |
| Upload validation | **PARTIAL** | Ext + size; no magic-byte MIME |
| Object storage / signed URLs | **NOT IMPLEMENTED** | Local disk uploads |

---

## 9. Infrastructure and operations

| Requirement | Status | Notes |
| --- | --- | --- |
| Compose stack | **IMPLEMENTED** | Healthy locally |
| API healthcheck | **IMPLEMENTED** | Passing |
| Worker | **IMPLEMENTED** | Running; healthcheck weaker than API |
| Postgres / Redis / Typesense | **IMPLEMENTED** | Up |
| Migrations (Alembic) | **IMPLEMENTED** | Present under API |
| Backup/restore runbook | **PARTIAL** | Ops docs exist for ingestion/search/pilot; **no dedicated backup/restore/incident suite as named runbooks yet** |
| Env validation | **PARTIAL** | Secrets optional with honest blocked status |
| Monitoring/alerting | **EXTERNALLY BLOCKED** / **NOT IMPLEMENTED** | No APM wired |

---

## 10. Frontend completion

| Area | Status | Notes |
| --- | --- | --- |
| Employer portal screens | **IMPLEMENTED BUT NOT LIVE VERIFIED** | Jobs/ATS/talent/assistant present |
| Candidate Expo core tabs | **IMPLEMENTED BUT NOT LIVE VERIFIED** | Discover/apps/saved/career/profile |
| Loading/empty/error (employer) | **IMPLEMENTED** | DataStates components used |
| Dead ends | Documented | Billing empty; SAMPLE notifications; invite accept missing; privacy toggles local-only; stale onboarding copy |
| Accessibility basics | **PARTIAL** | Some labels; not systematically tested |
| Usable without AI | **Yes** for marketplace loops | Assistants offline |

---

## 11. Priority backlog (non-AI)

Ordered for independently testable increments:

### P0 — Security / trust (Phase 1)
1. Candidate auth rate limiting + tests with limiter enabled  
2. Password reset request/confirm with **honest email blocked/queued** states (no fake send)  
3. Email verification request/confirm with same honesty  
4. Document JWT refresh/revocation as follow-up if out of scope for first increment  

### P1 — Candidate completion (Phase 2)
5. Wire discoverability / notification prefs to API  
6. Resume delete endpoint + mobile affordance  
7. Discover filter query wiring (minimal UI)  
8. Post-onboarding profile/preferences edit  

### P2 — Employer completion (Phase 3)
9. Invite-accept landing page  
10. Clarify verification operator runbook (ops token)  
11. Interview stage UX copy (no fake calendar)  
12. Employer billing remains blocked placeholder until gateway  

### P3 — Comms / billing / analytics / privacy / ops (Phases 4–8)
13. Server notification preferences + event model for candidate inbox (in-app first)  
14. Keep Resend blocked until key; expand templates without claiming delivery  
15. Billing: keep entitlement model; freeze QA plan toggle behind non-prod flag if missing  
16. Analytics: keep weekly report; no fake traction  
17. Upload MIME checks; employer export/delete  
18. Named ops runbooks (deploy, backup, incident, migration, worker)  

### P4 — Frontend polish (Phase 9)
19. Remove/replace SAMPLE notifications with empty/API state  
20. Fix privacy toggles; stale copy; preview auth note  

### Explicitly deferred
- Live Groq/Qwen activation (**DEFERRED BY FOUNDER**)  
- Final independent production audit  
- Production-ready declaration  
- Real payment processing  
- Real email delivery without Resend  

---

## 12. External dependencies (preview)

| Dependency | Blocks | Owner |
| --- | --- | --- |
| Rotated `GROQ_API_KEY` | Live AI only | Founder / ops — **deferred** |
| `RESEND_API_KEY` + domain | Transactional email | Ops |
| RevenueCat / store / Stripe | Real subscriptions | Founder + ops |
| Ops verification operator | Published employer jobs | Ops (`HIREASIAN_OPS_TOKEN`) |
| PostHog (optional) | Product analytics sink | Ops |
| Production domain / TLS / hosting | Production | Ops |
| Monitoring | Production ops | Ops |

Full register deferred to `EXTERNAL_DEPENDENCIES_REGISTER.md` at Phase 11 of this program.

---

## 13. Audit conclusion

HireAsian’s **non-AI marketplace core** (auth, jobs, swipe/apply, resume, employer ATS, match-1.0, offline assistants) is largely **implemented with strong API tests**. It is **not** production-complete: auth recovery, notifications, real billing, email delivery, employer GDPR parity, mobile wiring gaps, and ops runbooks remain.

**Do not block** this program on AI. Assistants already degrade offline.

**Next increment:** Phase 1 — candidate rate limiting + password reset/email verification scaffolds with honest delivery states and tests (no Resend required).
