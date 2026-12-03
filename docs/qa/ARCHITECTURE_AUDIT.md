# HireAsian — Architecture Audit

**Audit date:** 2026-12-02  
**Scope:** Candidate portal (Expo mobile + public Next.js web + FastAPI API)  
**Method:** Repository inspection + live Docker API probes (no production changes)

## Stack (verified)

| Layer | Technology |
| --- | --- |
| Monorepo | pnpm workspaces + Turbo |
| Candidate client | Expo Router ~58 / React Native 0.88 / Zustand |
| Public web | Next.js (App Router) in `apps/web` |
| Design tokens | `@hireasian/tokens` + `design/tokens` |
| API | FastAPI 0.115+ / Python 3.12 / Uvicorn |
| ORM / DB | SQLAlchemy 2 + Alembic → PostgreSQL 16 |
| Auth | Local JWT (`pyjwt` + `passlib[bcrypt]`); email+password |
| Search | Typesense 27.1 (enabled) with Postgres fallback |
| Cache / queue | Redis 7; transactional outbox + worker poller |
| Workflows | In-process `run_workflow` (`app/platform/workflow.py`); Temporal optional (`TEMPORAL_ENABLED=0`) |
| AI | `ai_gateway.complete` — offline/deterministic handlers when no provider key (tailor + CV parse) |
| Resume parse | `cv.parse` workflow via pypdf / python-docx / text-md |
| Payments | Entitlement plan toggle API only; RevenueCat **deferred** |
| File storage | Local volume `uploads/` (Docker `hireasian_uploads`) |
| Email | Webhook stub for application confirmation (secret header); no outbound mailer verified |
| Tests | pytest (API), vitest (mobile lib), `scripts/persona_smoke.py`, `scripts/qa_live_api_audit.py` |
| Deploy local | `docker-compose.yml` + `.env.docker` (see `docs/docker-mac.md`) |

## Application entry points

- **API:** `services/api/app/main.py` → `/api/v1/*`
- **Mobile:** `apps/mobile/app/_layout.tsx` (Expo Router file routes)
- **Web:** `apps/web/src/app/*/page.tsx`
- **Worker:** Docker `worker` service (outbox flush / purge / reindex ops)

## API surface (candidate-relevant)

Mounted under `/api/v1`:

- `GET /health`
- Auth: `POST /auth/register`, `POST /auth/login`, `GET|PATCH /auth/me`, `POST /auth/me/delete`, `GET /auth/me/export`
- Jobs: `GET /jobs`, `GET /jobs/{id}`, `POST /jobs/{id}/report`
- Swipes: `POST /swipes`, `DELETE /swipes/{job_id}`
- Saved: `GET /saved`
- Applications: `POST|GET /applications`, `GET|PATCH /applications/{id}`
- Resumes: upload, templates, facts get/put, me/preview/download
- Entitlements: `GET /entitlements`, `POST /entitlements/plan`, `POST /entitlements/plus`
- Webhooks: `POST /webhooks/email/application-confirmed`
- Ops: outbox flush, purge-due, search reindex, stack status

**Not present:** password reset, email verification, AI career chat API, push notification delivery, RevenueCat receipts, job filter params beyond `q`.

## Data model (high level)

- `candidates` — profile, JWT subject, `resume_*` fields, plan/entitlements, soft-delete
- `jobs` — ingested postings, `is_active`, content hash
- `swipes` / saved via swipe decision
- `applications` — status machine with package JSON; Applied requires confirm or webhook
- Outbox events for profile/search side effects

## AI / matching

- Fit scoring: `modules/matching/score.py` → scrubbed profile (strips protected attrs) + `services/fit`
- Tailor: `workflows/tailor_application.py` — **deterministic** from confirmed facts only (no invented employment)
- CV parse: structured facts; status stays `draft` until `PUT /resumes/facts` confirms enough kinds

## AuthZ notes

- Bearer JWT required for candidate resources
- Application detail returns **404** (not 403) for other users — IDOR blocked (verified)
- Webhook requires shared secret (401 without)

## Gaps vs product brief

| Capability | Architecture status |
| --- | --- |
| Candidate accounts | Implemented (local JWT) |
| Profile / onboarding | Mobile UI + `PATCH /auth/me` |
| Resume upload + parse | Implemented; confirm gate |
| Discover swipe | API + mobile deck |
| AI recommendations | Fit score + factors |
| Saved / dismiss | Swipes + `/saved` |
| Tailored resume / cover | Package generation (deterministic) |
| Assisted apply | Mobile assisted routes; no real ATS submit |
| Application tracker | Implemented statuses |
| AI career assistant | **Stub UI only** |
| Subscriptions | Plan toggle; **no store billing** |
| Notifications | Sample inbox / permission UI |
| Employer web | Marketing only |
