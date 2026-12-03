# Milestone 2 — Interview Intelligence — Test Report

**Date:** 2026-12-02  
**Scope:** ii-1.0.0 prep plan, mock sessions, STAR eval, mobile prep helpers  
**Production deploy:** **not performed**  
**Paid AI:** **not used**

## Verification matrix

| Surface | Result | Notes |
| --- | --- | --- |
| Plan determinism | **PASS** | `test_plan_deterministic` |
| 402 without plan | **PASS** | `test_plan_402_without_active_plan` |
| Invented company flagged | **PASS** | `test_invented_company_flagged` |
| Grounded STAR passes | **PASS** | `test_grounded_star_passes` + API flow |
| Engine version | **PASS** | `ii-1.0.0` |
| Alembic head | **PASS** | `20261202_0028` after `20261202_0027` |
| Mobile vitest | **PASS** | `apps/mobile/lib/interview/prep.test.ts` |

## Commands run

```bash
cd services/api && TYPESENSE_ENABLED=0 HIREASIAN_DISABLE_RATE_LIMIT=1 \
  uv run pytest tests/test_interview_intelligence_m2.py -q

cd apps/mobile && npm test -- lib/interview/prep.test.ts
```

## Regression note

No changes to match-1.0, RI, JSRI, tailor, or CPI engines — additive routes and tables only.