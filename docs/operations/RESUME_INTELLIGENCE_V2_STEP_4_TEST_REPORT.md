# Resume Intelligence V2 — Step 4 test report

**Date:** 2026-12-02  
**Environment:** Local `uv` pytest + Docker Compose Postgres  
**Production:** not deployed  

---

## Commands and results

### Full regression (scoped)

```bash
cd services/api
uv run pytest tests/test_resume_intelligence_v2.py \
  tests/test_resume_intelligence_v2_step4_eval.py \
  tests/test_resume_workflow.py \
  tests/test_resume_parse_markdown.py \
  tests/test_matching_engine.py \
  tests/test_intelligence_api.py \
  tests/test_profile_sanitize.py \
  tests/test_fit_scrubbed.py \
  tests/test_phase21_autonomous_apply.py \
  tests/test_phase22_autonomous_apply.py -q --tb=line
```

**Result:** **76 passed**, 0 failed

### Gold eval harness

```bash
uv run pytest tests/test_resume_intelligence_v2_step4_eval.py -q --tb=short -s
```

Writes `tests/fixtures/resume_intelligence_v2/gold/last_metrics.json`.

### Alembic (Compose)

```bash
docker compose exec -T api uv run alembic -c alembic.ini upgrade head
docker compose exec -T api uv run alembic -c alembic.ini current
```

**Result:** `20261202_0024 (head)`  
Candidates **76**; snapshots **10** after idempotency dedupe.

---

## Performance

| Measurement | Value |
| --- | --- |
| Gold eval 120 cases total | ~0.063 s |
| Per-case analyze | ~0.53 ms (CPU, in-process) |
| Snapshot idempotency | Unchanged behaviour + DB unique |

---

## Legacy compatibility

| Invariant | Status |
| --- | --- |
| match-1.0 | Unchanged (matching tests green) |
| intel-1.0 | Unchanged (intelligence API tests green) |
| PROTECTED_KEYS | Unchanged |
| Phase 21 / 22 | Green |
| resume_facts SoT | Unchanged |
| V2 API contracts | Additive (`parser_limitations` field only) |

---

## Files / migrations changed (Step 4)

- `services/api/app/modules/resume_intelligence_v2/evidence.py`  
- `services/api/app/modules/resume_intelligence_v2/taxonomy.py`  
- `services/api/app/modules/resume_intelligence_v2/versions.py`  
- `services/api/app/modules/resume_intelligence_v2/analyze.py`  
- `services/api/app/modules/resume_intelligence_v2/service.py`  
- `services/api/app/models/resume_intelligence.py`  
- `services/api/app/services/resume_parse.py`  
- `services/api/alembic/versions/20261202_0024_ri_snapshot_reviews_revision.py`  
- `services/api/tests/fixtures/resume_intelligence_v2/gold/*`  
- `services/api/tests/test_resume_intelligence_v2.py`  
- `services/api/tests/test_resume_intelligence_v2_step4_eval.py`  
- Docs under `docs/operations/` and `docs/architecture/` listed in Step 4 brief  

---

## Status matrix

| Bucket | Notes |
| --- | --- |
| **IMPLEMENTED** | Gold set 120; evidence-2.1.0 FP hardening; taxonomy seed expansion; parser limitations; migration 0024 unique idempotency |
| **TESTED LOCALLY** | Pytest regression + gold metrics |
| **TESTED AGAINST COMPOSE** | Migration 0024 apply + table/constraint verify |
| **DEFERRED** | Mobile RI; Career Potential; OCR; dual annotation; ESCO/O*NET |
| **BLOCKED** | ESCO/O*NET licensing |
| **NOT PRODUCTION READY** | Explicit |

**STOP after Step 4.** Await human review.
