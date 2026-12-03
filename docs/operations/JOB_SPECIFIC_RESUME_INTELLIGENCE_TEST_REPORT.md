# Job-Specific Resume Intelligence — Step 6 test report & final report

**Date:** 2026-12-02  
**Mode:** Design, implementation, controlled validation  
**Production:** STRICTLY PROHIBITED · **Paid AI:** PROHIBITED  

Status labels: **IMPLEMENTED** · **LOCALLY TESTED** · **COMPOSE TESTED** · **BROWSER TESTED** · **DEVICE TESTED** · **BLOCKED** · **DEFERRED**

---

## 1. Existing system audit

| Area | Finding |
| --- | --- |
| RI V2 | Candidate-only snapshots; `ri-v2.1.2`; evidence + RQ |
| match-1.0 | Frozen weights/API; mobile uses fit bars on job detail |
| intel-1.0 | Completeness unchanged |
| Jobs | Free-text JD + thin `skills`; preferred/qualifications weakly populated on ingest |
| Alembic head before Step 6 | `20261202_0024` |
| JSRI prior | Designed in API contract; **not implemented** |

**IMPLEMENTED** (audit captured in this Step 6 delivery)

---

## 2. Requirement extraction design

See [`docs/architecture/JOB_REQUIREMENT_EXTRACTION.md`](../architecture/JOB_REQUIREMENT_EXTRACTION.md).

- Structured fields first; section-aware JD scanning; no unsectioned keyword spam.
- Version `req-extract-1.0.0`.

**IMPLEMENTED** · **LOCALLY TESTED**

---

## 3. Evidence mapping implementation

See [`docs/architecture/JOB_EVIDENCE_MAPPING.md`](../architecture/JOB_EVIDENCE_MAPPING.md).

- Reuses RI `build_skill_evidence` + skill reviews.
- Classifications per Step 6 brief; related ≠ exact; cert ≠ competence.

**IMPLEMENTED** · **LOCALLY TESTED**

---

## 4. Snapshot and versioning design

Table `job_resume_analysis_snapshots` (migration `20261202_0025`):

- Keys: candidate, job, facts revision, job description revision, engine, reviews, coverage versions
- Idempotent unique constraint; historical rows retained
- Improvement decisions JSON (no fact mutation)

Versions: `rj-2.0.0` / `req-extract-1.0.0` / `evidence-map-1.0.0` / `coverage-1.0.0`

**IMPLEMENTED** · **COMPOSE TESTED** (`alembic` head `20261202_0025`)

---

## 5. API endpoints

| Method | Path | Status |
| --- | --- | --- |
| GET | `/api/v1/jobs/{job_id}/resume-analysis/v2` | **IMPLEMENTED** · **LOCALLY TESTED** · **COMPOSE TESTED** |
| POST | `/api/v1/jobs/{job_id}/resume-analysis/v2/analyze` | **IMPLEMENTED** · **LOCALLY TESTED** |
| GET | `/api/v1/jobs/{job_id}/resume-analysis/v2/snapshots` | **IMPLEMENTED** · **LOCALLY TESTED** |
| GET | `/api/v1/jobs/{job_id}/resume-analysis/v2/snapshots/{id}` | **IMPLEMENTED** · **LOCALLY TESTED** (IDOR 404) |
| GET | `/api/v1/jobs/{job_id}/resume-analysis/v2/requirements` | **IMPLEMENTED** · **LOCALLY TESTED** |
| POST | `/api/v1/jobs/{job_id}/resume-analysis/v2/improvements/{id}/decision` | **IMPLEMENTED** · **LOCALLY TESTED** |

`GET /jobs/{id}/match` **unchanged**.

Response always sets `overall_jsri_score: null` and embeds labelled `match_1_0`.

---

## 6. Mobile experience

| Item | Status |
| --- | --- |
| Client `lib/jobs/resumeAnalysis.ts` | **IMPLEMENTED** · **LOCALLY TESTED** (3 unit tests) |
| Screen `/job/resume-analysis/[id]` | **IMPLEMENTED** |
| Job detail CTA | **IMPLEMENTED** |
| Stack registration | **IMPLEMENTED** |
| Discovery/swipe unchanged | **IMPLEMENTED** (no code path) |
| Browser QA of JSRI screen | **DEFERRED** / **NOT** run in Step 6 (API+unit focus) |
| Device QA | **BLOCKED** (no Simulator/`adb`, same as Step 5.5) |

---

## 7. Evaluation dataset and metrics

110 synthetic pairs — see [`JOB_SPECIFIC_RESUME_INTELLIGENCE_EVALUATION.md`](./JOB_SPECIFIC_RESUME_INTELLIGENCE_EVALUATION.md).

| Metric | Value |
| --- | --- |
| Extraction P / R | 1.00 / 1.00 |
| Mapping accuracy | 0.93 |
| False-keyword pass | 1.00 |
| Coverage reproducibility | 1.00 |

**LOCALLY TESTED** via `tests/test_job_specific_ri_eval.py`

---

## 8. Exact tests and results

| Suite | Result |
| --- | --- |
| `tests/test_job_specific_ri.py` | **8 passed** |
| `tests/test_job_specific_ri_eval.py` | **2 passed** |
| `tests/test_matching_engine.py` + `tests/test_resume_intelligence_v2.py` (with JSRI) | **36 passed** combined run including JSRI |
| Mobile vitest (full) | **35 passed** (32 prior + 3 JSRI) |
| Mobile `tsc --noEmit` | Clean |

---

## 9. Migration status

| Item | Status |
| --- | --- |
| File | `20261202_0025_job_specific_resume_intelligence.py` |
| Compose Postgres | **COMPOSE TESTED** — `alembic current` = `20261202_0025` |
| Downgrade | Provided |

---

## 10. Security / privacy results

| Check | Result |
| --- | --- |
| Candidate auth required | **LOCALLY TESTED** (401/403) |
| IDOR on snapshots | **LOCALLY TESTED** (404) |
| Closed job | **LOCALLY TESTED** (410) |
| Employer JSRI routes | None added |
| Improvement accept mutates facts | **No** — decision only (**LOCALLY TESTED**) |
| Protected attrs in ranking | Not used; fairness pass on gold set |

---

## 11. Legacy compatibility

| System | Status |
| --- | --- |
| match-1.0 | Unchanged (`MATCH_ALGORITHM_VERSION == "match-1.0"`) |
| intel-1.0 | Untouched |
| Resume Quality / RI v2 | Untouched except shared evidence reuse |
| Upload / builder / discovery | Untouched |
| Phase 21/22 autonomous apply | Untouched |

---

## 12. Known limitations

1. Sourced JDs without Requirements sections yield sparse extractions skills (structured `skills` only).
2. Gold eval is synthetic/taxonomy-aligned — not a market accuracy claim.
3. Related→partial mapping can be conservative (`no_evidence_found` accepted in some gold alternatives).
4. Mobile JSRI UI not browser/device verified in this step.
5. Coverage fractions can be `null` when denominator is 0 — UI must not show as “0% competence” (guarded in client helper).

---

## 13. Production readiness

**Not production-ready.**

| Gate | Status |
| --- | --- |
| Local tests | Pass |
| Compose migration + smoke analyze | Pass |
| Browser QA | **DEFERRED** |
| Device QA | **BLOCKED** |
| Paid AI | Prohibited / unused |
| Human review | **Required before any deploy** |

---

## Deliverable index

| Doc |
| --- |
| [`docs/architecture/JOB_SPECIFIC_RESUME_INTELLIGENCE.md`](../architecture/JOB_SPECIFIC_RESUME_INTELLIGENCE.md) |
| [`docs/architecture/JOB_REQUIREMENT_EXTRACTION.md`](../architecture/JOB_REQUIREMENT_EXTRACTION.md) |
| [`docs/architecture/JOB_EVIDENCE_MAPPING.md`](../architecture/JOB_EVIDENCE_MAPPING.md) |
| [`docs/operations/JOB_SPECIFIC_RESUME_INTELLIGENCE_EVALUATION.md`](./JOB_SPECIFIC_RESUME_INTELLIGENCE_EVALUATION.md) |
| This report |

---

## STOP

Step **6 complete**. Awaiting human review. Do not start Step 7. Do not deploy.
