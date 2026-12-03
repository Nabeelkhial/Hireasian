# Continuous ingestion architecture

**Phase:** 5  
**Date:** 2026-12-02  
**Status:** Deployed on local Docker (api + worker rebuilt)

## Goals

Turn Phase 3 adapters + Phase 4 canonical intelligence into a continuously operating, observable supply pipeline without rewriting working adapters.

## Runtime topology

```
company_boards (registry + schedule fields)
        │
        ▼
worker loop (OUTBOX_FLUSH_SECONDS)
  ├─ outbox poller → Typesense side-effects
  └─ ingestion scheduler tick (INGESTION_SCHEDULER_ENABLED)
        │  Redis NX lock per board (prevent overlap)
        │  concurrency = INGESTION_BOARD_CONCURRENCY
        │  per-board timeout = company_boards.timeout_seconds
        ▼
hireasian_ingestion.sync_board
  → adapters → quality → enrichment → dedupe → jobs + job_sources
  → Typesense jobs_v2
  → ingestion_sync_runs (on sync-all)
```

Temporal remains optional (`TEMPORAL_ENABLED=0` by default). The worker scheduler is the smallest reliable solution compatible with the existing outbox worker.

## Scheduling semantics

| Concern | Behavior |
| --- | --- |
| Due selection | `is_active` and (`next_sync_at` null or ≤ now) and lock not stale |
| Overlap prevention | Redis `SET NX` key `hireasian:ingestion:board:{id}` + DB `sync_locked_at` |
| Success | Reset failures; set `next_sync_at = now + sync_interval_seconds` |
| Failure | Exponential backoff from interval; isolate to that board |
| Manual | `POST /ops/ingestion/sync-board/{id}`, `enable` queues immediately |
| Full sync | `POST /ops/ingestion/sync-all` (metrics persisted) |

## Discovery

`app/modules/ingestion/discovery.py` registers **only** boards that pass a live ATS probe. Seed list is curated (Stripe, Anthropic, Careem, Spotify, RemoteOK). No guessed board identifiers.

## API ops surface

- `GET /ops/ingestion/metrics`
- `GET /ops/ingestion/coverage`
- `POST /ops/ingestion/sync-all`
- `POST /ops/ingestion/sync-board/{id}`
- `POST /ops/ingestion/tick`
- `POST /ops/ingestion/seed-verified-boards`
- `POST /ops/ingestion/boards/{id}/enable|disable`
- `POST /ops/search/reindex`

## Migrations

- `20261202_0008` company_boards  
- `20261202_0009` canonical jobs / job_sources / sync runs  
- `20261202_0010` scheduler fields (`discovery_source`, `next_sync_at`, locks, reliability)

Entrypoint stamps historical create_all DBs to `0007` then upgrades through `0010`.
