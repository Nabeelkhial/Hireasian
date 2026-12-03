# Phase 21 — Regression report

**Updated:** 2026-12-02  
**AI / production audit:** Not in scope

## Suites run

| Suite | Result |
| --- | --- |
| `tests/test_phase21_autonomous_apply.py` | **11 passed** |
| `tests/test_applications.py` | **passed** (8) |
| `tests/test_swipes.py` | **passed** |

## Compatibility checks

| Check | Result |
| --- | --- |
| Assisted create still lands `awaiting_approval` / `assisted` | **PASS** (applications suite) |
| Swipe decisions unchanged (`pass`/`interested`/`priority`) | **PASS** |
| Applied still requires confirmation evidence on autonomous path | **PASS** (in-platform evidence) |
| No CAPTCHA bypass / no live mass partner submit | **PASS** (by design) |
| Quota still enforced on autonomous enqueue | **PASS** (policy + consume) |

## Deploy note

Compose API image must rebuild to pick up modules; run Alembic `20261202_0022` on Postgres before relying on new tables. Not production-deployed in this phase.
