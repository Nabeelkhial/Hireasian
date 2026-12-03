# Phase 5 regression report

**Date:** 2026-12-02  
**Scope:** Deployment reconciliation, scheduler, verified board seed, live sync

## 5.1 Deployment reconciliation

| Step | Result |
| --- | --- |
| Outdated image detected | Yes — pre-0008 schema (14 job cols, no company_boards) |
| Rebuild api/worker (monorepo Dockerfile) | **OK** |
| Alembic bootstrap stamp → 0007 | **OK** |
| Upgrade 0008 → 0009 → **0010** | **OK** |
| Schema: company_boards, job_sources, ingestion_sync_runs, fingerprint, discovery_source | **Verified** |
| Typesense `jobs_v2` reindex | **indexed=3** then grew with sync |
| `GET /ops/ingestion/metrics` | **200** (was 404 on old image) |
| Live active jobs before seed | **3** (bootstrap) |
| Live active jobs after sync | **1614** |

## Automated tests

| Suite | Result |
| --- | --- |
| API pytest (`PYTHONPATH` includes ingestion) | **53 passed** |
| Ingestion pytest | Run separately — Phase 4 suite preserved (22) |

New: `tests/test_ingestion_scheduler.py` (due boards, backoff, reliability).

## Live sync evidence

```
seed-verified-boards: attempted=5 registered=5 failed=0
sync-all: attempted=5 succeeded=5 failed=0
  jobs_fetched=1613 duration_ms=44015 sync_run_id=bc01d194-...
worker ingestion_tick: attempted=3 succeeded=3 (pre-sync-all)
```

## Scheduler behaviors verified

- Redis-backed overlap locks (worker + sync-all coexistence)
- Failure isolation (0 board failures on measured run)
- Worker restart path: entrypoint migrates, scheduler loop starts
- Typesense outage soft-fail preserved (reindex reports typesense bool)

## Scale testing

| Target | Status |
| --- | --- |
| 5 verified boards | **Measured** (~44s full sync, 1613 raw fetch) |
| 50 / 250 / 1000 boards | **Not run** — blocked on verified discovery expansion (no fabricated boards) |

## Remaining blockers

1. Broader verified board discovery for PK/SA/QA employers without public modern ATS APIs.
2. Country enrichment still `unknown` for majority — needs richer location parsing / Phase 6 AI.
3. Feed API still returns Typesense page size ≤100 (pagination product work).
4. Temporal not required; scheduler uses worker+Redis — enable Temporal only if ops demands workflows.
5. Remotive still legally held (Phase 2).

## Backward compatibility

- Candidate `JobOut` contract unchanged.
- Phase 3 adapters unchanged.
- Phase 4 dedupe/quality path unchanged.
