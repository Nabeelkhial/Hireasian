# Master Release Blockers — HireAsian

**Date:** 2026-12-02 · Post M0–13 lab  
**Production deployment:** Not authorised  

## Hard blockers (P0) — cannot claim production readiness

| ID | Blocker | Why | Lab progress | Exit criteria |
| --- | --- | --- | --- | --- |
| RB-01 | Secrets / monitoring / backups / on-call | Blind production | Checklist + `config_lint` CI | Staging drill + alerts |
| RB-02 | Applied confirmation integrity | Fake “Applied” destroys trust | Nudge + webhook stub + email sink | Live ESP confirm |
| RB-03 | Unverified remote CI | Silent regressions | Workflow + JUnit/ingestion/config-lint jobs | Green Actions on `main` |
| RB-04 | Paywall without payments | Misleading monetisation | QA gate + honesty + billing stub | Real IAP **or** store builds browse-only |
| RB-05 | Autonomous apply auth footguns | Unauthorised / wrong enqueue | **Closed (lab)** Bearer + tests | Prod monitoring residual |

## Soft blockers (marketplace GTM)

| ID | Item | Why |
| --- | --- | --- |
| RB-10 | Job inventory quality & freshness SLOs | Two-sided marketplace needs real, non-stale jobs |
| RB-11 | Employer-owned verified job supply | Liquidity beyond scrapes/adapters |
| RB-12 | Partner ATS submit (if marketing auto-apply) | Feature honesty |
| RB-13 | Browser + native journey evidence packs | “Works in pytest” ≠ product complete |
| RB-14 | Email delivery path | Auth + Applied + employer invites |

## Explicitly not blockers for lab / internal demos

- Interview Intelligence (planned Step 8) — product gap, not deploy safety if not marketed
- ESCO/O*NET import — legal deferred
- Agent marketplace — out of scope
- Temporal enabled by default
- DOCX export
- Push notifications (if copy says in-app only)

## Verification environments required before release claims

| Claim | Required evidence |
| --- | --- |
| Code complete | Merged PR + CI |
| Locally tested | pytest / vitest logs |
| Compose tested | Migration + HTTP smoke |
| Browser tested | Playwright / Expo web evidence pack |
| Native tested | Simulator/device report |
| Staging validated | Staging checklist |
| Production deployed | **Unauthorised in this program** |

## Current honest release posture

**Not production-ready.** Lab/Compose maturity is high for intelligence and core candidate APIs; operational, monetisation, and independent journey evidence remain blocking.
