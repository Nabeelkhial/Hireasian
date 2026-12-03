# Phase 20 — Regression report

**Updated:** 2026-12-02  
**Scope:** After refresh concurrency deploy  
**Production readiness:** Not declared  
**Native SecureStore:** Not claimed

## Services

| Service | Status |
| --- | --- |
| API | Rebuilt & healthy (`bc58db7ad1fe`) |
| Web `:3000` | Healthy — not restarted |
| Expo `:8081` | Healthy — not restarted |
| Alembic | `20261202_0021` |

## Automated tests

| Suite | Result |
| --- | --- |
| `tests/test_auth_refresh.py` | **6 passed** |
| `tests/test_refresh_concurrency.py` | **5 skipped** on host (Compose PG not on loopback) |
| Full API pytest | **151 passed, 6 skipped** |
| Mobile vitest (incl. auth-refresh) | **21 passed** |
| Web `tsc --noEmit` | **exit 0** |

## Live concurrency

| Suite | Result |
| --- | --- |
| 10 DB barrier trials | **10 / 10 PASS** |
| HTTP trials (in-container) | **8 / 8 concurrency PASS**; 2 rate-limited |

## Phase 19 gap closure

| Prior FAIL | Status |
| --- | --- |
| `refresh_concurrent_no_infinite_loop` (5×200) | **Fixed** on deployed API |

## Safety

| Check | Status |
| --- | --- |
| No AI calls | Pass |
| No email sends | Pass |
| No volume wipe | Pass |
| Secrets unchanged | Pass |
