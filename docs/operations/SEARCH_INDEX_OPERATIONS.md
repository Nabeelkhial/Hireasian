# Search Index Operations (Typesense `jobs_v3`)

## Collection

- Env: `TYPESENSE_JOBS_COLLECTION=jobs_v3` (was `jobs_v2`).
- Schema managed in `services/api/app/modules/search/jobs_index.py`.
- Soft-fail: if Typesense is down, `/api/v1/jobs` uses Postgres.

## Faceted / filterable fields

`company_name`, `location`, `city`, `country_code`, `source`, `skills`, `employment_type`, `seniority`, `workplace_type`, `remote_scope`, `industry`, `salary_currency`, `is_active`, `status`

Sortable: `fetched_at` (default), `salary_max`, text match.

## Reindex

```http
POST /api/v1/ops/search/reindex
```

Also runs after geo backfill when `reindex=true`.

Incremental: `upsert_job(job)` on ingest; `remove_job(id)` when expired/deleted.

## Recovery

1. Confirm Typesense healthy (`collections.retrieve()`).
2. Set `TYPESENSE_JOBS_COLLECTION=jobs_v3`.
3. Restart API / worker so `_ensured` recreates empty collection if missing.
4. `POST /ops/search/reindex` to load all active jobs from Postgres.
5. Smoke: `GET /api/v1/jobs?q=engineer&limit=5` → `meta.search_backend=typesense`.

## Deleted / expired

Inactive jobs are filtered with `is_active:true`. Prefer deleting docs via `remove_job` on expire; full reindex also heals drift.

## City / company filters

Free-text `city` and `company` are folded into the Typesense query and post-filtered after hydrate (exact facet equality is too brittle for partial strings). Postgres path uses `ILIKE`.
