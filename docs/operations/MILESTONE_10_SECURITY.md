# Milestone 10 — Security & privacy (lab pass)

**Date:** 2026-12-02

## Shipped

| Item | Evidence |
| --- | --- |
| `GET /api/v1/health/ready` + DB check | `health.py`, `tests/test_health.py` |
| `scripts/config_lint.py` prod default secrets | Expanded default token list |
| Employer org JSON export | `GET …/export` + settings UI (pre-existing) |

## Deferred

- Production secret rotation / APM (M0-R001)