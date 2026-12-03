# Phase 20 — Refresh token concurrency fix

**Updated:** 2026-12-02  
**Scope:** Deploy and verify refresh-token row locking  
**AI / email:** None  
**Native SecureStore:** Not claimed  
**Production readiness:** Not declared

## Root cause

Under Postgres `READ COMMITTED`, concurrent `POST /api/v1/auth/refresh` calls with the same raw token could all read an unrevoked `refresh_sessions` row before any commit, each minting a replacement. Phase 19 reproduced **5× HTTP 200** for one token.

`with_for_update()` alone was necessary but not sufficient for the full acceptance path: losers that observed `replaced_by` after the lock still ran **family revoke**, which killed the winner’s replacement. A short **reuse grace** (`REFRESH_REUSE_GRACE_SECONDS = 5`) rejects concurrent losers without cascading; true reuse after the grace (or after the child advances) still revokes the family.

## Transaction behavior

| Step | Behavior |
| --- | --- |
| Isolation | Postgres `read committed` (Compose) |
| Lock | `SELECT … FOR UPDATE` on the token row **before** validity checks |
| Checks under lock | `revoked_at` / `replaced_by` / expiry |
| Success | Issue replacement + set `replaced_by`, `revoked_at`, `last_used_at` in same txn |
| Commit | Endpoint `session.commit()` after minting access JWT |
| Concurrent loser | Waits for lock → sees rotated row → `refresh_reuse` **without** family revoke inside grace |
| True reuse (after grace / child advanced) | Family revoke preserved |

## Code changes

| File | Change |
| --- | --- |
| `services/api/app/modules/account/refresh.py` | `.with_for_update()`; `REFRESH_REUSE_GRACE_SECONDS`; conditional `revoke_family` |
| `services/api/tests/test_auth_refresh.py` | Sequential reuse asserts grace then family revoke |
| `services/api/tests/test_refresh_concurrency.py` | Barrier-based Postgres tests (skipped on host when local PG shadows Compose) |

## Backup evidence

| Item | Value |
| --- | --- |
| Path | `backups/hireasian-pre-phase20-20261202T053511Z.dump` |
| Size | 4 324 795 bytes |
| SHA-256 | `0e722231417b131d4af727ca0dd2f5749bbe95ad3f75b2b160d3fec31928ec7e` |
| Alembic | `20261202_0021` (unchanged; no migration required) |

## Deployment

| Item | Value |
| --- | --- |
| Service replaced | **API only** (`docker compose up -d --build --no-deps api`) |
| Image ID | `bc58db7ad1fe` (`hireasian-api:latest`, linux/arm64) |
| Manifest | `sha256:bc58db7ad1fef5bde640250f38c646396615004f585e2bb69b189e71a6f0cab4` |
| Volumes / DB reset | **None** |
| Web / Expo restarted | **No** (remain healthy) |

## Live Compose Postgres verification

### DB-session barrier trials (10 independent)

Evidence: `docs/operations/evidence/phase20_ten_db_trials.json`

| Metric | Result |
| --- | --- |
| Trials | 10 |
| Requests per trial | 5 overlapping sessions + Barrier |
| Passed | **10 / 10** |
| Successful rotations per trial | exactly **1** |
| Rejected | **4** (`refresh_reuse`) |
| Replacement tokens | **1** |
| Replacement works after race | **Yes** |
| Original reuse rejected | **Yes** |
| Unexpected 5xx | **None** |

Also: barrier harness 2-way / 5-way / 10-way **PASS** (`phase20_barrier_harness.log`).

### HTTP trials (in-container → API)

Evidence: `phase20_live_http_trials.json`

| Trials 1–8 | **PASS** — statuses `[200,401,401,401,401]`; replacement works `200`; original reuse `401` |
| Trials 9–10 | **Inconclusive** — refresh/register **429** rate limit after verification burst (not a concurrency regression) |

## Host pytest note

`tests/test_refresh_concurrency.py` is **skipped** on this Mac because `127.0.0.1:5432` is a local Postgres without role `hireasian` (Compose publishes `*:5432` but host PG wins on loopback). Live verification used the API container’s `DATABASE_URL` → Compose Postgres.

## Remaining limitations

- Host-loopback cannot reach Compose Postgres without stopping local PG or remapping ports.  
- Aggressive HTTP refresh bursts still hit `auth_refresh` / register rate limits.  
- Native SecureStore still unverified.  
- Not production-ready; no production audit.
