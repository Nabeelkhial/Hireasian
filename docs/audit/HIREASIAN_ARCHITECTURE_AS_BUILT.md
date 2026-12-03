# HireAsian — Architecture As-Built (Read-Only Audit)

**Audit date:** 2026-12-02  
**Method:** Repository inspection + read-only Compose Postgres queries. No code/schema/env changes. No paid AI calls. No live applications.

## Monorepo

| Path | Role |
| --- | --- |
| `apps/mobile` | Expo Router candidate app (~58), port 8081 |
| `apps/web` | Next.js 15 App Router — marketing + employer + ops (single app), port 3000 |
| `services/api` | FastAPI 0.1.0, SQLAlchemy, Alembic (22 revisions through `20261202_0022`) |
| `services/ingestion` | Python package + CLI; ATS adapters |
| `packages/tokens`, `packages/contracts` | Design tokens + shared contracts |
| `design/` | Screen inventory + HTML sources (handoff) |
| `docs/` | Architecture, ops, QA, marketplace, AI, audit |
| Root | `pnpm`/`turbo` for JS; Python via `uv`; `docker-compose.yml` |

**No in-repo CI** (no `.github/workflows`).

## Runtime topology (as composed)

```
┌─────────────────┐   ┌──────────────────────────────┐
│ apps/mobile     │   │ apps/web                     │
│ Expo :8081      │   │ marketing / employer / ops    │
└────────┬────────┘   │ Next :3000                   │
         │            └──────────────┬───────────────┘
         └──────────────┬────────────┘
                        ▼
              ┌─────────────────────┐
              │ services/api :8000  │
              │ FastAPI + Alembic   │
              └──────────┬──────────┘
     ┌───────────┬───────┼────────┬────────────┐
     ▼           ▼       ▼        ▼            ▼
 Postgres    Typesense  Redis   worker     Temporal*
  :5432       :8108    locks   outbox+     optional
                       only    apply drain  profile
                       │
                       ▼
            services/ingestion adapters
            → upsert jobs / boards / sync_runs
```

\* `TEMPORAL_ENABLED` defaults to 0 in `.env.docker`; workflows fall back to in-process `run_workflow`.

## API surface (mounted `/api/v1`)

Routers in `services/api/app/api/v1/`: `health`, `auth`, `jobs`, `swipes`, `saved`, `applications`, `autonomous_apply`, `notifications`, `resumes`, `entitlements`, `intelligence`, `employer`, `marketplace`, `admin_ops`, `webhooks`.

## Data stores

| Store | Actual use |
| --- | --- |
| Postgres | Canonical jobs, candidates, applications, ATS, outbox, consents, attempts, refresh sessions |
| Typesense | Job search index `jobs_v3`; soft-fail → SQL |
| Redis | Ingestion board locks only — **not** rate-limit store, **not** outbox broker |
| Upload volume | Resume files under compose volume |

## Background work

`services/api/docker/worker.sh` loop: publish outbox → `drain_queue` (autonomous apply) → optional ingestion scheduler tick.

## Auth model

- Candidate/employer: local HS256 JWT (`HIREASIAN_JWT_SECRET`); refresh families with Phase 20 `FOR UPDATE` + reuse grace (`modules/account/refresh.py`).
- Ops: shared `HIREASIAN_OPS_TOKEN`.
- Device fallback: `X-Device-Id` when no Bearer (`owner_key_from_headers`).
- **Not** productized Supabase Auth despite some README wording.

## Contradictions (docs vs code)

1. Root README still frames employer portal / multi-ATS as deferred — **code has both**.
2. Older audits claim Redis-backed outbox — **outbox is Postgres**.
3. QA feature inventory lags Phase 15–21 (auth recovery, notifications, career chat, autonomous apply exist in API).
4. Compose `temporal-worker` build context may diverge from `api`/`worker` (risk when Temporal profile enabled).

## Live Compose inventory snapshot (2026-12-02, read-only)

| Metric | Value |
| --- | --- |
| Jobs total / active | 1622 / 1619 |
| Ownership active sourced / employer | 1618 / 1 |
| Sources | greenhouse 1413, lever 104, remoteok 101, hireasian 4 |
| Boards | greenhouse 3, lever 1, remoteok 1 (no Ashby/SR boards registered) |
| Candidates / orgs / verified orgs | 1 / 8 / 1 |
| Applications / ATS apps | 8 / 1 |
| Last sync finished | 2026-12-02 02:58:58 UTC |
