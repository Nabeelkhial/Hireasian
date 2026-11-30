# HireAsian

AI-native job marketplace. Candidate mobile app first (Expo), public/employer web later (Next.js), FastAPI backend.

**Spec:** `docs/superpowers/specs/2026-12-01-hireasian-mvp-design.md`  
**Design:** `design/` (screenshots, `.dc.html`, tokens, handoff)  
**Phase 0 plan:** `docs/superpowers/plans/2026-12-01-phase-0-foundation.md`

## Stack

| Layer | Tech |
| --- | --- |
| Mobile | Expo + React Native + TypeScript |
| Web | Next.js + TypeScript + Tailwind |
| API | FastAPI + Pydantic |
| Data (local) | Postgres 16 + Redis 7 via Docker Compose |
| Packages | `@hireasian/tokens`, `@hireasian/contracts` |

## Prerequisites

- Node 22+
- [pnpm 9](https://pnpm.io) — if `pnpm` fails via Corepack, use `npx pnpm@9.15.0 …`
- [uv](https://docs.astral.sh/uv/) for Python
- Docker (for Postgres/Redis)

## Setup

```bash
# JS workspace
npx pnpm@9.15.0 install

# Python API
cd services/api && uv sync && cd ../..

# Datastores
docker compose up -d
```

## Run

```bash
# API — http://localhost:8000/api/v1/health
cd services/api && uv run uvicorn app.main:app --reload --port 8000

# Web — http://localhost:3000
npx pnpm@9.15.0 --filter @hireasian/web dev

# Mobile (starts at Welcome → onboarding → Discover)
EXPO_PUBLIC_API_URL=http://localhost:8000 npx pnpm@9.15.0 --filter @hireasian/mobile start
```

On a physical device, set `EXPO_PUBLIC_API_URL` to your machine’s LAN IP (not localhost).


Root shortcuts (same as above after install):

```bash
npx pnpm@9.15.0 dev:web
npx pnpm@9.15.0 dev:mobile
```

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
```

Discover on mobile: swipe right = interested, left = pass, up = priority; buttons mirror gestures; Undo toast; empty = “You're caught up”.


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
