# Phase 6 Regression Report — Global Job Marketplace

Date: 2026-12-02  
Scope: Geographic intelligence, search filters, Typesense `jobs_v3`, discovery presentation, analytics hooks, docs.

## 1. Active canonical jobs

**1,614** active jobs (unchanged supply; no fabricated jobs).  
5 verified boards still active (Stripe, Anthropic, Careem, Spotify, RemoteOK).

## 2. Country enrichment before / after

| Stage | Unknown country | Notes |
| --- | --- | --- |
| Phase 5 baseline | **1,408 / 1,614** (87.2%) | Pre–Phase 6 |
| After geo-1.1 backfill (buggy ISO) | 252 unknown | False CA/IN from US states — **reverted** via geo-1.2 |
| After geo-1.2 full backfill | **321 / 1,614** (19.9%) | Honest unknown retained |

After geo-1.2 (measured):

| Code | Count |
| --- | ---: |
| US | 767 |
| unknown | 321 |
| GB | 134 |
| IE | 89 |
| CA | 79 |
| SG | 62 |
| IN | 52 |
| JP | 32 |
| DE | 21 |
| AU | 22 |
| KR | 12 |
| FR | 10 |
| AE | 6 |
| PK | 3 |
| MY | 2 |
| NZ | 2 |

Priority markets present: PK, AE, SG, MY, IN. GCC city aliases covered in unit tests; live volume still thin until more boards.

## 3. Jobs with verified locations

**1,293 / 1,614** (80.1%) have a non-null `country_code`.  
Unknown remains a valid state (remote / vague ATS strings).

## 4. Search filters implemented

All listed in `meta.supported_filters` and backed by Typesense and/or Postgres:

`q`, `country_code`, `workplace_type`, `employment_type`, `seniority`, `salary_min`, `salary_max`, `salary_currency`, `city`, `company`, `industry`, `skills`, `posted_after`, `exclude_swiped`, `sort`, `limit`, `offset`

Sort: `recent` | `relevance` | `salary_desc` | `fit`  
Related: `GET /api/v1/jobs/{id}/related`

## 5. Search performance (live Docker, Typesense `jobs_v3`)

Typical latencies on localhost (single request, warm):

| Query | Backend | Latency |
| --- | --- | --- |
| list limit=20 | typesense | ~15–40 ms |
| `q=engineer` | typesense | ~20–50 ms |
| `country_code=US` | typesense | ~15–40 ms |
| geo backfill + reindex 1614 | — | ~7 s |

Full reindex: 1,614 docs into `jobs_v3` (collection healed to match active Postgres rows).

## 6. Search relevance evaluation

- Transparent sorts only (no opaque AI ranker).
- Text relevance via Typesense `_text_match` when `sort=relevance`.
- Fit sort uses existing deterministic fit module; missing profile → no penalty (`fit_score=null`).
- Unit coverage: filter matrix + geo priority countries + US-state non-collision.

## 7. Zero-result search rate

Smoke: `q=zzzznonexistentxyz` → 0 results, `zero_results` analytics property on `job_search`.  
Aggregate production rate not yet measurable (analytics sink is capture-hook only in this env).

## 8. Candidate workflow

| Flow | Result |
| --- | --- |
| Discover feed | `exclude_swiped=true` + honest workplace/location chips |
| Job detail | Source attribution, salary disclosure, workplace, confidence |
| Saved / swipes | Preserved |
| Related jobs | Endpoint live |
| Applications | Preserved (destination = `apply_url`) |

## 9. Tests

| Suite | Result |
| --- | --- |
| API (`pytest`) | **63 passed** (was 53) |
| Ingestion (`pytest`) | **32 passed** (was 22) |
| New: `test_jobs_search_filters.py` | 10 tests |
| New: `test_geo_intelligence.py` | 11 tests |

## 10. Outstanding defects / follow-ups

1. **Live priority-market volume** still low (PK=3, AE=6) until more verified boards — Remotive remains legal hold.
2. **Multi-location strings** (e.g. `SF | NYC`) may still pick a single country; acceptable for v1.
3. **Skills filter** on Postgres path skipped (JSON contains dialect); Typesense path supports it.
4. **Saved searches / recent searches UI** — API/meta ready; dedicated mobile search screen not rebuilt (Discover remains swipe-first).
5. **Search analytics aggregation dashboard** — events emitted; no BI sink in this phase.
6. A few `San Francisco…` rows still tagged `CA` when string shape is non-ATS (investigate multi-pipe locations).

## Docs delivered

- `docs/architecture/GLOBAL_JOB_MARKETPLACE.md`
- `docs/architecture/GEOGRAPHIC_INTELLIGENCE.md`
- `docs/architecture/JOB_SEARCH_RELEVANCE.md`
- `docs/operations/SEARCH_INDEX_OPERATIONS.md`
- `docs/qa/PHASE_6_REGRESSION_REPORT.md`

## Ops endpoints added

- `POST /api/v1/ops/jobs/geo-backfill`
- `GET /api/v1/ops/jobs/geo-coverage`
