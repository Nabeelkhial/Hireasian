# Phase 19 — Live authentication and session verification

**Updated:** 2026-12-02  
**Scope:** Controlled E2E auth/session verification against running services  
**AI:** No Groq/Qwen calls  
**Email:** No real sends  
**Native SecureStore:** **Not verified** (not claimed)  
**Production readiness:** **Not** declared

## Environment

| Check | Result |
| --- | --- |
| API `:8000` health | HTTP 200 (`status=ok`, version `0.1.0`) |
| Web `:3000` | HTTP 200 (`/employer/login`, `/employer/interviews`, `/ops`) |
| Expo `:8081` | HTTP 200 |
| Alembic head | `20261202_0021` |
| JWT secret configured | Yes (`HIREASIAN_JWT_SECRET` set) |
| Access TTL | `expires_in=86400` (24h) |
| Services restarted | **No** |
| Docker images rebuilt | **No** |
| Migrations run | **No** |

## Test accounts

Designated synthetic fixtures only (`docs/operations/evidence/phase17_test_accounts.json`):

- Candidate: `p17-cand-87797@example.com`
- Employer: `p17-emp-87797@example.com`
- Other candidate: `p17-oc3-87797@example.com`

Passwords/JWTs/refresh tokens are **not** printed in this report (fingerprints only in evidence JSON).

---

## Step 3 — Authentication

| Test | Result | Endpoint | Expected | Actual |
| --- | --- | --- | --- | --- |
| Candidate valid login | **PASS** | `POST /api/v1/auth/login` | 200 + access + refresh | 200; `expires_in=86400` |
| Candidate invalid login | **PASS** | `POST /api/v1/auth/login` | 401 | 401 Invalid email or password |
| Candidate `/me` authenticated | **PASS** | `GET /api/v1/auth/me` | 200 matching email | 200 |
| Candidate `/me` unauthenticated | **PASS** | `GET /api/v1/auth/me` | 401 | 401 |
| Expired access JWT | **PASS** | `GET /api/v1/auth/me` | 401 | 401 (minted expired fixture) |
| Employer valid login | **PASS** | `POST /api/v1/employer/auth/login` | 200 | 200 |
| Employer invalid login | **PASS** | `POST /api/v1/employer/auth/login` | 401 | 401 |
| Employer `/me` authenticated | **PASS** | `GET /api/v1/employer/me` | 200 | 200 |
| Employer `/me` unauthenticated | **PASS** | `GET /api/v1/employer/me` | 401 | 401 |

Evidence: `docs/operations/evidence/phase19_api_session.json`

---

## Step 4 — Refresh (candidate)

| Test | Result | Endpoint | Expected | Actual |
| --- | --- | --- | --- | --- |
| Valid refresh rotates | **PASS** | `POST /api/v1/auth/refresh` | 200; new refresh ≠ old | rotated |
| Reuse of rotated token | **PASS** | `POST /api/v1/auth/refresh` | 401 reuse | 401 + reuse message |
| Family revoked after reuse | **PASS** | `POST /api/v1/auth/refresh` | 401 for sibling | 401 |
| Invalid refresh | **PASS** | `POST /api/v1/auth/refresh` | 401 | 401 |
| Concurrent refresh (live Docker) | **FAIL** | `POST /api/v1/auth/refresh` ×5 | ≤1 success | **5×200** (race) |
| Client no refresh loop | **PASS** | `apps/mobile/lib/api.ts` | skips `/auth/refresh` | code inspection |

### Defect — concurrent refresh race

**Reproducible on live API:** five parallel refreshes with the same raw refresh token all returned **200** and minted multiple siblings before reuse detection could see `revoked_at` / `replaced_by`.

**Code change made (host tree only):** `rotate_refresh_token` now uses `SELECT … FOR UPDATE` via SQLAlchemy `.with_for_update()` in `services/api/app/modules/account/refresh.py`.

**Live deploy:** **Not** applied — Phase rules forbade Docker rebuild / service restart. Running container still has the race until next API image rebuild.

Host `tests/test_auth_refresh.py`: **6 passed** after the code change.

Employer auth has **no** refresh tokens (JWT-only) — refresh suite N/A for employer.

---

## Step 5 — Logout

| Test | Result | Endpoint | Expected | Actual |
| --- | --- | --- | --- | --- |
| Logout succeeds | **PASS** | `POST /api/v1/auth/logout` | 200; `refresh_revoked=true` | yes |
| Revoked refresh rejected | **PASS** | `POST /api/v1/auth/refresh` | 401 | 401 |
| Access JWT until expiry | **PASS** | `GET /api/v1/auth/me` | 200 (documented policy) | 200 |
| Fresh login after logout | **PASS** | `POST /api/v1/auth/login` | new refresh | yes |

---

## Step 6 — Employer web session (Playwright)

| Test | Result | Expected | Actual |
| --- | --- | --- | --- |
| Login via UI | **PASS** | leave `/employer/login` | `/employer` |
| Authenticated page | **PASS** | interviews content | loaded |
| Reload persistence | **PASS** | stay signed in (`localStorage`) | yes |
| Token key present | **PASS** | `ha_employer_token` | present |
| Logout | **PASS** | clear + gate | yes |
| Protected after logout | **PASS** | redirect / sign-in | yes |
| Console token leak | **PASS** | none | 0 hits |

Evidence: `phase19_web_session.json`, `p19_employer_*.png` — **7 PASS / 0 FAIL**

---

## Step 7 — Expo web session (not native)

| Test | Result | Notes |
| --- | --- | --- |
| App launches | **PASS** | `:8081` |
| Tokens in `sessionStorage` | **PASS** | access/refresh; meta in localStorage |
| Authenticated settings | **PASS** | session injected |
| Reload same tab | **PASS** | sessionStorage persists |
| Logout clears storage | **PASS** | |
| New browser context empty | **PASS** | sessionStorage not shared |
| Console leak | **PASS** | |
| Explicitly not native SecureStore | **PASS** | documented |

Evidence: `phase19_expo_web_session.json` — **9 PASS / 0 FAIL**  
**Do not treat as native SecureStore verification.**

---

## Step 8 — Security

| Check | Result |
| --- | --- |
| Cross-account candidate→employer | **PASS** (403) |
| Other candidate sees self only | **PASS** |
| Rate limit on login | **PASS** (429 under burst; IP + email buckets) |
| API log JWT/password literals (tail 300) | **PASS** (0 matches) |
| Playwright console secret patterns | **PASS** |
| Native SecureStore | **NOT RUN** |

Note: Aggressive rate-limit probe temporarily exhausted candidate login IP bucket (`30/900s`); employer login remained available. Saved candidate access token still valid for `/auth/me` afterward.

---

## Counts

| Suite | PASS | FAIL | BLOCKED | NOT RUN |
| --- | --- | --- | --- | --- |
| API session | 21 | 1 | 0 | 0 |
| Employer web Playwright | 7 | 0 | 0 | 0 |
| Expo web Playwright | 9 | 0 | 0 | 0 |
| **Total recorded** | **37** | **1** | **0** | **0** |

Native SecureStore device checks: **NOT RUN** (Phase 18 still blocked on toolchain).

## Code changes

1. `services/api/app/modules/account/refresh.py` — `.with_for_update()` on refresh-session select (concurrent rotation race). **Not live in Docker API yet.**

## Next necessary work

1. Rebuild/redeploy API container (when rebuild is permitted) to activate `FOR UPDATE` locking; re-run concurrent refresh on live Postgres.  
2. Native SecureStore simulator verification (Phase 18 blocker) remains separate.
