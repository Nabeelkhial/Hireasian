# Phase 4 regression report

**Date:** 2026-12-02  
**Scope:** Canonical job schema, dedupe, quality, enrichment, search facets, metrics

## Test results (measured)

| Suite | Result | Notes |
| --- | --- | --- |
| `services/ingestion` pytest | **22 passed** | Includes 11 Phase 3 + 11 Phase 4 intelligence tests |
| `services/api` pytest | **50 passed** | Backward-compatible JobOut / list/detail |

### Phase 4 cases covered

- Exact duplicate (same source + id)
- Cross-source merge via canonical URL
- Fingerprint merge (same company + content)
- Similar titles / different roles → **not** merged
- Near-duplicate without forced merge
- Quarantine (scam / missing title)
- Missing optional description → not quarantined
- Salary + location enrichment
- Multi-source expiry keeps canonical alive
- Reactivation after expiry
- URL normalization
- Sync isolation (provider failure)

## Live system snapshot (pre-redeploy)

Docker API at `:8000` still running **Phase 3-era** image (metrics route **404** until rebuild):

| Metric | Value |
| --- | --- |
| Health | `ok` |
| Active jobs (API list) | **3** |
| Search backend | `typesense` |
| Titles observed | Product Designer; Platform Engineer; Senior Product Manager, Payments |

No fabricated production counts. Post-redeploy: run `alembic upgrade head`, `sync-all`, then `GET /api/v1/ops/ingestion/metrics`.

## Backward compatibility

- `JobOut` / `JobDetailOut` fields unchanged
- `uq_jobs_source_external_id` retained
- Greenhouse CLI `seed-fixture` / `fetch-board` retained
- Phase 3 adapters untouched
- Typesense collection name bumped to **`jobs_v2`** (env `TYPESENSE_JOBS_COLLECTION`) so schema facets apply cleanly; reindex required after deploy

## Known limitations

1. Near-duplicate auto-merge is intentionally conservative.
2. Enrichment is deterministic lexicon/regex only (no LLM in Phase 4).
3. Live Docker stack must be rebuilt to pick up migration `0009` and metrics route.
4. Full-table company scan for Layer-4 is capped at 50 candidates (acceptable at current scale).
