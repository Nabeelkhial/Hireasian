# Job quality operations

**Phase:** 4.3–4.4 / 4.7  
**Code:** `hireasian_ingestion/quality.py`, `enrichment.py`

## Quality score (0–100)

Deterministic deductions for:

- Missing title / company / invalid apply URL → **quarantine**
- Scam phrase signals → **quarantine**
- Empty or thin description → score only (not quarantine alone)
- Suspicious compensation ranges → score only

Optional fields missing **never** auto-reject a otherwise valid job.

## Quarantine

- `jobs.status = quarantined`
- `jobs.is_active = false`
- `jobs.quarantine_reason` set
- Excluded from discover feed and Typesense active filters

Review via SQL / future admin UI:

```sql
SELECT id, title, company_name, quarantine_reason, data_quality_score
FROM jobs WHERE status = 'quarantined';
```

## Enrichment (`extraction_version = det-1.0`)

Deterministic only in Phase 4:

- Title normalization
- Seniority / employment / workplace classification
- Asia-first location aliases (SG, AE, SA, QA, PK, IN, MY, PH, BD, …)
- Skill lexicon extraction
- Salary range parsing when explicit in text or structured raw fields

**Never invent** missing salary or company identity.

## Metrics endpoint

After deploying Phase 4 API + migration:

`GET /api/v1/ops/ingestion/metrics`

Returns active/quarantined/expired counts, board registry health, and last `ingestion_sync_runs` row.

## Sync logs

Structured log lines:

- `board_sync_ok` — provider, fetched, inserted, merged, quarantined, expired, duration_ms
- `board_sync_fail` — provider, error, duration_ms
- `invalid_apply_url` — source, external_id

## Operator playbook

1. `alembic upgrade head` (through `20261202_0009`)
2. `hireasian_ingestion sync-all`
3. Check metrics endpoint / `ingestion_sync_runs`
4. Investigate boards with `consecutive_failures > 0`
5. Reindex search: `POST /api/v1/ops/search/reindex` (collection `jobs_v2`)
