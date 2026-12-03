# HireAsian — Existing System Audit (Phase 1)

**Date:** 2026-12-02  
**Scope:** Full monorepo inspection before marketplace expansion  
**Method:** Code inventory, live Docker API probe, design handoff review, prior QA evidence  
**Status:** Phase 1 complete — no major greenfield rewrite started in this phase

---

## 1. Executive snapshot

HireAsian today is a **candidate-first MVP modular monolith**:

| Layer | Location | State |
| --- | --- | --- |
| Candidate mobile | `apps/mobile` (Expo 58 / RN) | Functional on Expo **web**; native binaries not verified |
| Public marketing web | `apps/web` (Next.js) | Marketing / pricing / product pages only |
| API | `services/api` (FastAPI) | Working candidate APIs + ops seams |
| Ingestion | `services/ingestion` | **Greenhouse-only** CLI + fixture seed |
| Design | `design/` | Full candidate + employer + admin screen handoff |
| QA | `docs/qa/` | Extensive audit; post-rebuild regressions green for prior P1/P2 |

**Live probe (Docker `:8000`):** 3 active Greenhouse jobs (Bamboo Health, Harbor Labs, Nova Fintech); Typesense up; Temporal disabled.

**Honest product position:** Strong candidate MVP loop (auth → resume → discover → prepare → track) on a tiny seeded job corpus. **Not** yet a global marketplace with continuous multi-ATS ingestion, employer portal, admin console, RevenueCat, or production auth recovery.

---

## 2. Repository map

```
apps/mobile          Expo candidate app (file-based expo-router)
apps/web             Next.js public shell (no candidate auth)
services/api         FastAPI + SQLAlchemy + Alembic + worker
services/ingestion   Greenhouse fetch/normalize/upsert CLI
packages/tokens      Design tokens
packages/contracts   Shared contracts package
design/              Screenshots + .dc.html source of truth
docs/                Specs, ADRs, QA, architecture
fixtures/personas/   Synthetic CVs for QA
scripts/             persona_smoke, qa_live_api_audit, docker helper
docker-compose.yml   Postgres, Redis, Typesense, api, worker (+ profiles)
```

---

## 3. What is implemented and working

### 3.1 Backend API (`services/api`)

| Area | Evidence | Notes |
| --- | --- | --- |
| Health | `GET /api/v1/health` | PASS live |
| Auth register/login/me/patch | `api/v1/auth.py` | Local JWT + bcrypt |
| Soft-delete + export | `POST /auth/me/delete`, `GET /auth/me/export` | 30d purge ops |
| Profile HTML rejection | `modules/profile/sanitize.py` | **SEC-03 verified** |
| Jobs list/detail/report | `api/v1/jobs.py` | Typesense `q` + Postgres fallback |
| Swipes + undo | `api/v1/swipes.py` | Persist decisions |
| Saved | `api/v1/saved.py` | From interested/priority |
| Applications prepare/patch | `api/v1/applications.py` | Applied requires confirm |
| Resume upload/template/facts/PDF | `api/v1/resumes.py` + `services/resume_parse.py` | **RESUME-08 verified** |
| Entitlements plan toggle | `api/v1/entitlements.py` | QA/dev only |
| Ops | outbox flush, purge, reindex, stack | `api/v1/admin_ops.py` |
| Fit scoring | `modules/matching` + `services/fit.py` | Scrubs protected attrs |
| AI gateway | Deterministic handlers | Offline tailor + cv.parse |
| Outbox | Redis-backed poller worker | Typesense sync sink |
| Temporal bridge | Optional | `TEMPORAL_ENABLED=0` by default |

**Preserve — do not regress:**

- Sofía-style markdown role extraction (`###` + month-year dates).
- `resume_status` draft → ready via confirmed facts / template.
- Applied never without `confirmed` / webhook secret.
- Application IDOR → 404 for other users.
- Soft-delete session block.
- Script/HTML rejection on profile text fields.
- Typesense isolation in unit tests (`TYPESENSE_ENABLED=0`).

### 3.2 Ingestion (`services/ingestion`)

| Capability | State |
| --- | --- |
| Greenhouse public board fetch | Implemented (`greenhouse.py`) |
| Normalize + content hash | Implemented |
| Upsert by `(source, external_id)` | Implemented |
| Fixture seed CLI | `seed-fixture` |
| Live board CLI | `fetch-board --board <token>` |
| Typesense upsert after write | Best-effort |
| Tests | normalize + upsert unit tests |

### 3.3 Candidate mobile (`apps/mobile`)

Working screens (Expo web verified in QA): welcome, onboarding, resume flows, Discover swipe, Saved, Applications, Profile, Paywall shell, Settings, notifications permission UI, apply preview/assisted routes.

MOB-01 blank root: **resolved** (welcome initial route + replace).

### 3.4 Marketing web (`apps/web`)

Home, product, pricing, signup/login pointers to Expo, talent page.

### 3.5 Data & infra (local Docker)

Postgres 16, Redis 7, Typesense 27, API + outbox worker. Compose profiles for web/mobile/Temporal.

### 3.6 Tests & QA harness

- API pytest (~50).
- Mobile vitest (18).
- Ingestion pytest.
- `scripts/persona_smoke.py` (5 personas).
- `scripts/qa_live_api_audit.py`.
- Docs under `docs/qa/` including PRODUCTION_READINESS + FINAL_REGRESSION.

---

## 4. What is implemented but incomplete

| Area | Gap |
| --- | --- |
| Job model | Missing salary, seniority, workplace type, skills arrays, geo fields, last-verified, company FK |
| Ingestion | Single provider; no company registry table; no scheduled multi-board sync; no expiry worker |
| Search filters | Only `q`; no salary/remote/country facets in API |
| Matching | Heuristic fit; no persistent match cache; no skill-gap artifacts |
| Onboarding | Hard-coded password `hireasian-dev-pass` on finish; no email verify |
| Assisted apply | Channel exists; no real ATS submit / confirmation email pipeline |
| AI career | UI stub chips only |
| Notifications | Sample inbox + permission screen; no delivery |
| Billing | Plan string toggle; no RevenueCat/webhooks |
| Admin ops | JSON ops endpoints only — no admin UI app |
| Temporal | Code present; not on in default compose |
| Supabase | JWT secret seam only |

---

## 5. What is mocked / deterministic / QA-only

| Item | Nature |
| --- | --- |
| `ai_gateway.complete` without provider key | Deterministic handlers (not LLM) |
| Tailor package | Template from confirmed facts |
| Entitlements `/plan` | Explicit QA activation |
| Career “AI” prompts | Banner “coming with Plus” |
| Notifications list | Local sample content |
| Job corpus in Docker | Fixture / few Greenhouse boards — **tiny**, not a market |
| Onboarding password | Dev constant |

**Rule going forward:** no hidden mocks in production paths; QA toggles must stay clearly labeled.

---

## 6. What is disconnected

| Piece A | Piece B | Issue |
| --- | --- | --- |
| `design/screens/4-employer` | Runtime apps | Design only — no employer app |
| `design/screens/5-admin` | Runtime apps | Design only — ops API ≠ dashboard |
| Ingestion CLI | API worker schedule | Manual CLI; not scheduled in worker |
| Company boards | Database | Board tokens passed as CLI args; no registry |
| Temporal package | Default deploy | Disabled |
| Expo native | Store builds | No `ios/`/`android/` checked in; no Xcode/adb in QA env |
| RevenueCat docs | Code | Comments + marketing copy only |
| Email webhook | Mailer | Secret-gated webhook without outbound email |

---

## 7. What is missing (vs marketplace mission)

1. **Company / board registry** and admin import UX.  
2. **Multi-ATS adapters** (Lever, Ashby, Workday, …) + job boards (RemoteOK, Remotive, RSS).  
3. **Scheduled incremental sync**, retries, DLQ, provider health.  
4. **Canonical job schema expansion** + secondary dedupe + expiry.  
5. **Employer portal** (register, post, pipeline).  
6. **Admin dashboard** (ingestion, moderation, users).  
7. **Email verification, password reset, push/email notifications.**  
8. **Real monetization** (RevenueCat / store receipts).  
9. **Functional AI career assistant** with authz’d context.  
10. **Staging/prod runbooks** beyond local Docker docs.  
11. **Analytics warehouse / product dashboard** (beyond in-memory meter).  
12. **Native mobile release pipeline.**

---

## 8. What is broken / residual risk

| Item | Severity | Notes |
| --- | --- | --- |
| Prior RESUME-08 / SEC-03 / MOB-01 / PYTEST-01 | Closed | Verified post Docker rebuild |
| Discover card copy “unlock after profile parse” with ready resume | Low | UX inconsistency |
| Full 12-step onboarding automation | Low/Med | Zustand wiped on hard navigations |
| Docker CLI from Cursor agent | Ops | Operator must rebuild compose |
| Host Postgres vs Docker role mismatch | Ops | Don’t point host uvicorn at wrong DB |
| Tiny job set | Product | Marketplace illusion if presented as global |

---

## 9. What is already production-adjacent (local)

Safe to **extend**, not replace:

- FastAPI modular layout (`modules/`, `platform/`, `workflows/`).
- Outbox + worker pattern.
- Typesense soft-fail search.
- Greenhouse normalize/upsert pattern.
- Candidate honesty gates (confirm Applied, confirmed facts).
- Protected-attribute scrubbing in matching.
- Docker Compose baseline.
- Design tokens + candidate screen inventory.

---

## 10. Prior OSS ingestion decision (already in repo)

`docs/architecture/oss-job-ingestion-audit.md` (2026-12-01) concluded:

- Own Python pipeline; prefer public ATS JSON APIs.
- `kalil0321/ats-scrapers` as **EXTRACT/ADOPT candidate** after smoke.
- Reject LinkedIn/Indeed scrapers for commercial ToS risk.
- Phase 1 consequence: Greenhouse connector — **done**.

**Phase 2 complete:** see `docs/research/OPEN_SOURCE_JOB_INGESTION_RESEARCH.md` (ats-scrapers ADOPT; job-crawler / job-forager REFERENCE; NC company lists REJECT).

---

## 11. Data model gaps vs required canonical job

Current `jobs` columns: `source`, `external_id`, `title`, `company_name`, `location`, `apply_url`, `description_text`, `is_active`, `content_hash`, `raw`, timestamps.

**Missing vs mission §4:** company_id, skills, department, employment_type, seniority, workplace_type, city/region/country, remote flags, salary fields, posted/first-seen/last-seen/last-verified, structured requirements.

Dedupe today: unique `(source, external_id)` + content hash skip. No secondary URL/title/location merge.

No company registry entity.

---

## 12. Authentication & authorization inventory

| Mechanism | State |
| --- | --- |
| Email/password JWT | Working |
| Device id header | Used for swipes/apps ownership seams |
| Supabase JWT | Env hook only |
| Email verify / password reset | Missing |
| Employer roles | Missing |
| Admin RBAC | Ops endpoints unauthenticated beyond network trust — **gap for production** |
| File upload authz | Me-scoped resume download |

---

## 13. AI inventory

| Capability | Implementation |
| --- | --- |
| CV parse | Heuristic `parse_resume_text` via `cv.parse` workflow |
| Tailor application | Deterministic cover/excerpt from confirmed facts |
| Fit score | Rule-based `score_job_for_profile` |
| Career chat | Not implemented |
| Provider LLM | Gateway ready; no keyed provider in default env |

---

## 14. Recommended build order (aligned to mission phases)

Given the audit, **do not rewrite** the API or Expo app. Extend:

1. **Phase 2** — Done: `docs/research/OPEN_SOURCE_JOB_INGESTION_RESEARCH.md`.  
2. **Phase 3** — Company/board registry + Greenhouse multi-board schedule + 1–2 more ATS adapters (prefer public JSON).  
3. **Phase 4** — Job schema migration, expiry, richer dedupe.  
4. **Phase 5** — Typesense schema/facets for filters.  
5. **Phase 6+** — Matching cache, employer/admin apps, notifications, RevenueCat, native.

---

## 15. Phase 1 exit criteria

| Criterion | Met? |
| --- | --- |
| Full-stack inventory documented | **Yes** |
| Working vs incomplete vs missing classified | **Yes** |
| Verified fixes listed for preservation | **Yes** |
| Live job/source snapshot recorded | **Yes** (3 Greenhouse jobs) |
| Major implementation deferred until audit done | **Yes** |

**Next:** Phase 3 — company registry + source adapters (ats-scrapers dependency; own normalize/upsert). No production deploy or paid services without approval.
