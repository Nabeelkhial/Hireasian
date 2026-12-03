# Environment Report

**Date:** 2026-12-02  
**Target:** Local Docker Desktop (Mac) + host Next/Expo where already running

## Services observed

| Service | Endpoint | Status |
| --- | --- | --- |
| API (Docker) | `http://127.0.0.1:8000/api/v1/health` | **UP** — `{"status":"ok","service":"api","version":"0.1.0"}` |
| Ops stack | `GET /api/v1/ops/stack` | Typesense enabled+up; Temporal **disabled** |
| Jobs index | `GET /api/v1/jobs` | Returns 3 jobs; `search_backend=typesense` |
| Public web | `http://127.0.0.1:3000` | **UP** (HTTP 200) — Next marketing site |
| Expo web | `http://127.0.0.1:8081` | Process responds HTTP 200; **blank UI** in browser automation (BLOCKED for interactive QA) |
| Postgres / Redis / Typesense | via compose | Inferred healthy from API behavior; Docker CLI sock denied to agent |

## Config (names only — values not printed)

From `.env.docker` / compose:

- `DATABASE_URL`, `REDIS_URL`
- `TYPESENSE_*`, `TEMPORAL_*` (`TEMPORAL_ENABLED=0`)
- `HIREASIAN_JWT_SECRET`, `HIREASIAN_WEBHOOK_SECRET`
- `CORS_ORIGINS`, `EXPO_PUBLIC_API_URL`, `OUTBOX_FLUSH_SECONDS`

No production secrets were modified. No `.env` overwrite performed.

## Bootstrap commands (documented, not re-run destructively)

```bash
docker compose --env-file .env.docker up -d --build postgres redis typesense api worker
# optional: --profile web | mobile | temporal
```

See `docs/docker-mac.md`.

## Test runners available

| Suite | Command | Result this audit |
| --- | --- | --- |
| API pytest | `cd services/api && .venv/bin/pytest` | **38 pass / 1 fail** (`test_list_jobs_active_only` — Typesense env pollution) |
| Mobile vitest | `pnpm --filter @hireasian/mobile test` | **18/18 pass** |
| Persona smoke | `python3 scripts/persona_smoke.py` | **5/5 pass** against live API |
| Live QA audit | `python3 scripts/qa_live_api_audit.py` | See evidence JSONL |

## Blockers

1. **Docker CLI from agent:** `permission denied` on `~/.docker/run/docker.sock` — could not `docker compose ps` / exec; API still reachable on host port 8000.
2. **Expo web UI:** blank accessibility tree at `:8081` — candidate interactive journeys **BLOCKED** in this automation environment.
3. **RevenueCat / store sandbox:** not wired — payment flows **NOT IMPLEMENTED**.
4. **Outbound email / Expo Push:** not configured for delivery verification.
5. **Temporal:** disabled in `.env.docker` — workflows run in-process only.

## Safe assumptions for QA

- Synthetic `@example.com` accounts only
- No real employer submissions
- No real card charges
- Plan activation via `POST /entitlements/plan` (QA toggle)
