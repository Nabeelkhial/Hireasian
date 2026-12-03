# Ingestion scheduler runbook

## Enable / configure

`.env.docker` (worker):

| Variable | Default | Meaning |
| --- | --- | --- |
| `INGESTION_SCHEDULER_ENABLED` | `1` | Worker runs due-board ticks |
| `INGESTION_TICK_SECONDS` | via `OUTBOX_FLUSH_SECONDS` sleep | Loop cadence (worker sleeps between outbox+tick) |
| `INGESTION_BOARD_CONCURRENCY` | `3` | Max parallel board syncs |
| `INGESTION_DEFAULT_INTERVAL_SECONDS` | `3600` | Default per-board interval |
| `REDIS_URL` | `redis://redis:6379/0` | Distributed board locks |

## Deploy reconcile

```bash
docker compose --env-file .env.docker build api worker
docker compose --env-file .env.docker up -d api worker
# Entrypoint stamps historical DBs then alembic upgrade → 20261202_0010
curl -s http://localhost:8000/api/v1/ops/stack | jq
curl -s http://localhost:8000/api/v1/ops/ingestion/metrics | jq
curl -s -X POST http://localhost:8000/api/v1/ops/search/reindex | jq
```

## Seed verified boards (live probe required)

```bash
curl -s -X POST 'http://localhost:8000/api/v1/ops/ingestion/seed-verified-boards?require_live=true' | jq
```

Failed probes are **not** registered.

## Manual sync

```bash
# All active boards
curl -s -X POST http://localhost:8000/api/v1/ops/ingestion/sync-all | jq

# One board
curl -s -X POST http://localhost:8000/api/v1/ops/ingestion/sync-board/<uuid> | jq

# Scheduler tick only
curl -s -X POST http://localhost:8000/api/v1/ops/ingestion/tick | jq
```

## Enable / disable board

```bash
curl -s -X POST http://localhost:8000/api/v1/ops/ingestion/boards/<uuid>/disable | jq
curl -s -X POST http://localhost:8000/api/v1/ops/ingestion/boards/<uuid>/enable | jq
```

## Overlap & recovery

- Redis lock prevents two workers syncing the same board.
- Stale DB locks older than 30 minutes are ignored.
- Worker restart: due boards with `next_sync_at <= now` are picked on the next tick.
- Provider failure does not stop other boards (`sync_all_active` / tick isolation).

## Alerts (operator checks)

1. `consecutive_failures > 0` on boards in metrics
2. `last_run.error_summary` non-null
3. `scheduler_enabled` false unexpectedly
4. Typesense `typesense_up` false → Postgres fallback still serves jobs
