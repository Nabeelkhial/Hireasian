# Canonical job data model

**Phase:** 4.1  
**Date:** 2026-12-02  
**Migration:** `20261202_0009_canonical_job_intelligence`

## Design principles

1. **`jobs` is the canonical listing** returned by the public API (`JobOut` unchanged).
2. **`job_sources` stores per-provider observations** (reconciliation / attribution).
3. **Reuse existing columns** — do not rename API-facing fields.
4. **Nullable enrichment** — never invent salary, company, or location values.
5. **`is_active` remains the feed gate**; `status` adds `active | expired | quarantined | closed`.

## Field mapping (proposed → implemented)

| Proposed | Implemented | Notes |
| --- | --- | --- |
| id | `jobs.id` | UUID PK |
| source | `jobs.source` | Primary / first-seen source |
| source_job_id | `jobs.external_id` | Kept name for API/ORM compat |
| source_board_id | `jobs.company_board_id` | FK → `company_boards` |
| canonical_url | `jobs.canonical_url` | Normalized apply URL |
| original_url | `jobs.source_url` | Original posting URL |
| external_reference | `job_sources` + `raw` | Per-source; requisition in raw when present |
| title | `jobs.title` | Required |
| normalized_title | `jobs.normalized_title` | Deterministic |
| description | `jobs.description_text` | Plain text |
| description_html | `jobs.description_html` | Optional |
| employment_type / seniority / … | matching columns | Enrichment fills when detected |
| company_* | columns on `jobs` | Domain/logo/etc. nullable |
| location + city/region/country | `location` + structured cols | `location` kept for API |
| compensation | salary_* columns | Only when parsed or structured in source |
| published_at / discovered_at | `published_at` / `first_seen_at` | |
| last_seen_at / last_verified_at | same | |
| expires_at / closed_at | same | |
| status / consecutive_misses | same | |
| content_hash / description_hash / fingerprint | same | |
| deduplication_group_id | same | Near-dup grouping |
| data_quality_score / source_confidence / extraction_version | same | |

## Related tables

### `job_sources`

Unique `(source, source_job_id)`. Links many observations to one `jobs.id`. Tracks `is_active_on_source`, `consecutive_misses`, URLs, and light metadata.

### `ingestion_sync_runs`

Persisted metrics for `sync-all` (boards, inserts, merges, quarantine, duration).

### `company_boards` (Phase 3)

Unchanged registry of employer ATS boards.

## API contract

`GET /api/v1/jobs` and `GET /api/v1/jobs/{id}` still return:

`id`, `title`, `company_name`, `location`, `apply_url`, `source`, optional fit fields, detail `description_text`.

New **optional** query filters: `country_code`, `workplace_type`, `employment_type`, `seniority`, `salary_min`.
