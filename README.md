# OpenJobClaw

AI-native job marketplace. Candidate mobile app first (Expo), public web (Next.js), FastAPI backend.

**Spec:** `docs/superpowers/specs/2026-12-01-hireasian-mvp-design.md`  
**Design:** `design/` (screenshots, `.dc.html`, tokens, handoff)

## Personas & CV fixtures

Five QA personas with résumés live under `fixtures/personas/` (Singapore PM, India backend, Japan designer, UAE growth marketer, Philippines new grad).

```bash
python3 scripts/persona_smoke.py   # API health, swipes, saved, applications + CV checks
```

## Candidate MVP status (local)

Shipped end-to-end on device/web Metro:

- Welcome (animated deck) → 12-step onboarding (skippable after Method)
- Discover swipe (pass / interested / priority + buttons + undo)
- Job detail → Prepare application (human-approved; never auto-Applied)
- Tabs: Discover, Applications, Saved, AI Career, Profile + Paywall shell
- API: jobs, swipes, saved, applications (Applied requires `confirmed: true`)

Still deferred vs full launch gate: Supabase auth, RevenueCat, employer portal, agent marketplace.

**Search / workflows:** Typesense + Temporal seams are wired. Without those containers the API falls back to Postgres `ILIKE` search and in-process `run_workflow` retries.

## Stack

| Layer | Tech |
| --- | --- |
| Mobile | Expo + React Native + Reanimated + Gesture Handler |
| Web | Next.js + TypeScript + Tailwind |
| API | FastAPI + Pydantic + SQLAlchemy |
| Data (local) | Postgres 16 + Redis + Typesense via Docker Compose; **SQLite fallback** if Docker unavailable |
| Workflows | In-process by default; Temporal when `TEMPORAL_ENABLED=1` + worker |
| Packages | `@hireasian/tokens`, `@hireasian/contracts` |

## Prerequisites

- [Docker Desktop for Mac](https://www.docker.com/products/docker-desktop/) (recommended path)
- Or for native host: Node 22+, [pnpm 9](https://pnpm.io), [uv](https://docs.astral.sh/uv/)

## Run APIs in Docker (Mac)

```bash
# FastAPI + Postgres + Redis + Typesense + outbox worker
docker compose --env-file .env.docker up -d --build postgres redis typesense api worker

curl -s http://localhost:8000/api/v1/health
# → {"status":"ok",...}

# Optional: web / Expo / Temporal profiles
docker compose --env-file .env.docker --profile web --profile mobile --profile temporal up -d --build
```

Full notes: [`docs/docker-mac.md`](docs/docker-mac.md)

## Native setup (without app containers)

```bash
# JS workspace
npx pnpm@9.15.0 install

# Python API
cd services/api && uv sync && cd ../..

# Datastores only (Postgres, Redis, Typesense)
docker compose up -d postgres redis typesense

# Optional Temporal + UI (profile)
docker compose --profile temporal up -d
```

### Typesense

- Default API key: `hireasian-dev-key` (compose)
- Env: `TYPESENSE_HOST=localhost` `TYPESENSE_PORT=8108` `TYPESENSE_API_KEY=hireasian-dev-key`
- Disable: `TYPESENSE_ENABLED=0`
- Reindex: `POST /api/v1/ops/search/reindex` then `POST /api/v1/ops/outbox/flush`
- Feed search: `GET /api/v1/jobs?q=payments` (Typesense when up, else Postgres)

### Temporal

```bash
# Terminal A — worker (after temporal profile is up)
cd services/api && TEMPORAL_ENABLED=1 TEMPORAL_HOST=localhost:7233 \
  uv run python -m app.platform.temporal_worker

# Terminal B — API using Temporal (falls back inline if worker/host down)
cd services/api && TEMPORAL_ENABLED=1 TEMPORAL_HOST=localhost:7233 \
  uv run uvicorn app.main:app --reload --port 8000
```

UI: http://localhost:8088 · status: `GET /api/v1/ops/stack`

## Run

```bash
# API (Postgres via compose) — http://localhost:8000/api/v1/health
cd services/api && uv run uvicorn app.main:app --reload --port 8000

# Or SQLite without Docker:
cd services/api && DATABASE_URL='sqlite+pysqlite:///./hireasian.db' \
  TYPESENSE_ENABLED=0 \
  uv run uvicorn app.main:app --reload --host 0.0.0.0 --port 8000

# Web — http://localhost:3000
npx pnpm@9.15.0 --filter @hireasian/web dev

# Mobile web — http://localhost:8081 (Welcome → onboarding → tabs)
cd apps/mobile && EXPO_PUBLIC_API_URL=http://127.0.0.1:8000 \
  npx pnpm@9.15.0 exec expo start --web --port 8081
```

On a physical device, set `EXPO_PUBLIC_API_URL` to your machine’s LAN IP (not localhost).

## Job ingestion (Phase 1)

Audit: `docs/architecture/oss-job-ingestion-audit.md` — own Greenhouse connector; no LinkedIn/Indeed scrapers.

```bash
# Migrate Postgres (compose must be up)
cd services/api && DATABASE_URL=postgresql+psycopg://hireasian:hireasian@localhost:5432/hireasian uv run alembic upgrade head

# Seed from offline Greenhouse fixture (creates tables if needed)
cd services/ingestion && PYTHONPATH=../api uv run python -m hireasian_ingestion seed-fixture

# List jobs
curl -s http://localhost:8000/api/v1/jobs | jq

# Record a swipe (idempotent per device + job)
curl -s -X POST http://localhost:8000/api/v1/swipes \
  -H 'Content-Type: application/json' -H 'X-Device-Id: mobile-dev-1' \
  -d '{"job_id":"<uuid>","decision":"interested"}'

# Saved + applications
curl -s -H 'X-Device-Id: mobile-dev-1' http://localhost:8000/api/v1/saved | jq
curl -s -H 'X-Device-Id: mobile-dev-1' http://localhost:8000/api/v1/applications | jq
```

Discover: swipe right = interested, left = pass, up = priority; buttons mirror gestures; Undo toast. Applications never mark Applied without user confirmation.


## Test

```bash
npx pnpm@9.15.0 --filter @hireasian/tokens test
npx pnpm@9.15.0 --filter @hireasian/contracts test
cd services/api && uv run pytest -v
cd services/ingestion && uv run pytest -v
npx pnpm@9.15.0 --filter @hireasian/mobile typecheck
npx pnpm@9.15.0 --filter @hireasian/web build
```

## Monorepo layout

```
apps/mobile          Expo candidate app
apps/web             Next.js public shell
services/api         FastAPI
services/ingestion   Greenhouse normalize + upsert CLI
packages/tokens      Design tokens (from design/tokens)
packages/contracts   Shared API types
design/              UI handoff (source of truth for screens)
docs/                Specs, plans, ADRs, OSS audit
```

# Hireasian
