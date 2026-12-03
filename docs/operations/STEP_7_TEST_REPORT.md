# Step 7 — Career Potential Intelligence — Test Report

**Date:** 2026-12-02  
**Engine:** `cp-2.0.0`  
**Migration:** `20261202_0027`  
**Production deploy:** **not performed**

## Verification matrix

| Surface | Result | Notes |
| --- | --- | --- |
| Local pytest CPI + eval | **PASS** | 8 passed (134 labelled cases) |
| Local regression RI/JSRI/tailor/match/21/22/CPI | **PASS** | 78 passed |
| Mobile vitest | **PASS** | `lib/career/potential.test.ts` |
| Compose migrate | **PASS** | Alembic head `20261202_0027` |
| Compose HTTP smoke | **PASS** | CPI analyze + plan + match-1.0 |
| Browser | **Not re-verified** | Screens wired |
| Native device | **Not run** | Deferred |

## Security / fairness exercised

- IDOR on snapshots (other candidate → 404)
- Prestige counterfactual pathway-set equality
- No employability score
- Plans do not mutate resume facts
- Career gaps not penalised (eval harness)

## Known limitations

- Native occupation seed only (ESCO/O*NET import blocked)
- Pathway coverage limited to pack edges
- Synthetic eval ≠ production accuracy claim
- Employer sharing of CPI not implemented (by design)

## Commands

```bash
cd services/api && TYPESENSE_ENABLED=0 HIREASIAN_DISABLE_RATE_LIMIT=1 \
  uv run pytest tests/test_career_potential_eval.py tests/test_career_potential.py -q
```
