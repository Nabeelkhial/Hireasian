# Job ingestion operations

**Status:** Phase 3–5 continuous ingestion (Docker worker scheduler live)  
**Related:** `docs/architecture/CONTINUOUS_INGESTION_ARCHITECTURE.md`, `docs/operations/INGESTION_SCHEDULER_RUNBOOK.md`, `docs/operations/MARKET_COVERAGE_REPORT.md`, `docs/architecture/CANONICAL_JOB_DATA_MODEL.md`

## Architecture

```
company_boards (registry)
  → SourceAdapter (greenhouse|lever|ashby|smartrecruiters|remoteok|ats-scrapers*)
  → NormalizedJob
  → quality + enrichment + dedupe
  → upsert_jobs → jobs (canonical) + job_sources (per provider)
  → Typesense jobs_v2 (best-effort)
  → ingestion_sync_runs (metrics)
```

One board failure never stops `sync-all`.

\* Optional: `pip install "hireasian-ingestion[ats-scrapers]"` for Workday/Workable/BambooHR/iCIMS/Jobvite.

## CLI

From `services/ingestion` (API package on `PYTHONPATH`):

```bash
# Register a board
uv run python -m hireasian_ingestion register-board \
  --provider greenhouse --board stripe --company Stripe

# Import seeds (edit/verify before production)
uv run python -m hireasian_ingestion import-boards \
  --csv fixtures/sample_boards.csv

# Sync one board
uv run python -m hireasian_ingestion sync-board --provider greenhouse --board stripe

# Sync all active boards
uv run python -m hireasian_ingestion sync-all

# Legacy Greenhouse helpers still work
uv run python -m hireasian_ingestion fetch-board --board stripe --company Stripe
uv run python -m hireasian_ingestion seed-fixture
```

## Migration

```bash
cd services/api && uv run alembic upgrade head
# 20261202_0008_company_boards
# 20261202_0009_canonical_job_intelligence (job enrichment cols, job_sources, ingestion_sync_runs)
```

## Metrics

```bash
curl -s http://localhost:8000/api/v1/ops/ingestion/metrics | jq .
```

Persisted on each `sync-all` into `ingestion_sync_runs`.

## RemoteOK attribution

Jobs from RemoteOK store `_attribution: "Remote OK"` in `raw`. UI must show source name and a **dofollow** link to the original job URL.

## Remotive

Not enabled. Requires written commercial clearance (see research doc).

## Health fields on `company_boards`

| Field | Meaning |
| --- | --- |
| `last_successful_sync_at` | Last OK sync |
| `last_sync_error` | Last failure message |
| `consecutive_failures` | Incremented on failure; reset on success |
| `is_active` | Admin can disable a provider board |

## Expiry

Jobs linked to a board that are missing from a successful fetch increment `consecutive_misses`. At threshold (default **3**), `is_active=false`. Temporary provider outages do not expire immediately.
