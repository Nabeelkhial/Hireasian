# Step 6.5 — Job-Specific Resume Tailoring — Test Report

**Date:** 2026-12-02  
**Engine:** `tailor-1.0.0` / `tailor-suggest-1.0.0`  
**Migration:** `20261202_0026`  
**Production deploy:** **not performed** (human review stop)

## Verification matrix

| Surface | Result | Notes |
| --- | --- | --- |
| Local pytest (uv) | **PASS** | Tailoring + eval: 12 passed |
| Local pytest JSRI regression | **PASS** | JSRI + tailor: 18 passed |
| Local pytest Phase 21/22 + RI v2 + match | **PASS** | 54 passed |
| Mobile vitest | **PASS** | `resumeTailoring.test.ts` 2 passed |
| Compose migrate | **PASS** | Alembic head `20261202_0026` |
| Compose HTTP smoke | **PASS** | register → facts → draft → JSRI → PDF `%PDF` |
| Browser (Expo web) | **Not re-verified this step** | Screens wired; prior Expo web flaky historically |
| Native device | **Not run** | Export path opens URL; PDF bytes validated via API |

## Tailoring tests (`test_job_resume_tailoring.py`)

Covered:

- Engine version pins (`tailor-1.0.0`, `rj-2.0.0`, `match-1.0`)
- Invented metric rejection
- Gap suggestions require input (no fabricated bullets)
- Draft idempotency; master document unchanged after draft create
- Accept / reject persistence; approve
- IDOR (other candidate → 404)
- PDF export OK; DOCX → 422
- Version history with `force_new`
- JSRI coexistence

## Integrity eval (`test_job_resume_tailoring_eval.py`)

10 labelled cases (`ei-001`…`ei-010`) — **100% pass** on local uv run.

## Compose smoke (2026-12-02)

```
register 200
facts 200
draft 200 (2 suggestions)
jsri 200 engine rj-2.0.0
pdf 200 %PDF
```

## Security / privacy checks exercised

- Candidate-scoped version fetch/approve (IDOR test)
- No automatic master overwrite
- Rejected suggestions retained in `suggestions` + `decisions`

## Known gaps / limitations

- DOCX export unsupported (by design — upload-only infrastructure)
- Promote job-version → master not implemented (explicit future)
- Auth for mobile PDF `Linking.openURL` may not attach Bearer on all platforms — preview markdown shown in-app; export endpoint is token-authenticated
- Native device QA deferred
- Application association tested via API code path; full billed apply flow not required for Step 6.5 (no auto-submit)

## Commands

```bash
cd services/api && TYPESENSE_ENABLED=0 HIREASIAN_DISABLE_RATE_LIMIT=1 \
  uv run pytest tests/test_job_resume_tailoring_eval.py tests/test_job_resume_tailoring.py -q

cd apps/mobile && npx vitest run lib/jobs/resumeTailoring.test.ts
```
