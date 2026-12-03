# Master Test Strategy — HireAsian

**Date:** 2026-12-02 · Milestone 0  

## Layers

| Layer | Purpose | Current state |
| --- | --- | --- |
| Unit | Business rules, engines | Strong for intelligence + matching |
| API | AuthZ, IDOR, persistence | Broad pytest (~41 modules) |
| Integration | DB, workers, ingestion | Compose + package tests |
| Eval / gold | RI, JSRI, Tailor, CPI, match | Present; synthetic honesty required |
| Browser | Candidate + employer journeys | Historical; not continuous CI |
| Native | iOS/Android | Largely blocked / deferred |
| Security | IDOR, RBAC, tokens | Partial suites; needs dedicated pass |
| Regression | Frozen engines + Phase 21/22 | Must run each milestone |

## Minimum E2E journeys (track to completion)

1. Register → profile  
2. Resume upload → confirmed facts  
3. Facts → RI V2  
4. RQ → JSRI  
5. JSRI → tailor → export  
6. Discover → save  
7. Discover → prepare application → track  
8. Interview invite → (future) prep  
9. CPI → development plan  
10. Employer register → publish job  
11. Employer job → application → ATS  
12. ATS → interview  
13. Consent → autonomous attempt (mock)  
14. Result → candidate notification  

## Rules

- Skipped/blocked tests must not be reported as pass.  
- Distinguish local / Compose / browser / native / staging.  
- Never submit real applications or charge real payments in QA.  
- Preserve match-1.0 / RI / JSRI / Tailor / CPI / Phase 21–22 suites.

## Tooling

- API: `uv run pytest` in `services/api`  
- Ingestion: package tests under `services/ingestion`  
- Mobile: Vitest for libs; Expo for UI  
- Browser: Playwright (employer historically)  
- CI: `.github/workflows/ci.yml` — prove remote green as P0  

## Milestone reporting template

Each milestone report must list: implemented · unit · API · Compose · browser · native · blocked · deferred · regressions run · P0/P1 deltas.
