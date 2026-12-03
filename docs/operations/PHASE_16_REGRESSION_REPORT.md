# Phase 16 — Regression report

**Updated:** 2026-12-02  
**AI calls:** None  
**Offline AI eval snapshot:** Unchanged  

## Environment

| Service | Status after Phase 16 |
| --- | --- |
| API | Rebuilt, healthy, Alembic **0021** |
| Postgres / Redis / Typesense | Preserved |
| Worker | Preserved |
| Web `:3000` | Local Next restarted during Phase 16 UX verification; `/ops` and `/employer/interviews` compiled 200 earlier in the pass (process may need relaunch after agent exits) |
| Expo `:8081` | Preserved (not rebuilt for Phase 16) |

## Backup evidence

| File | Size | SHA-256 |
| --- | --- | --- |
| `backups/hireasian-pre-0021-20261202T045446Z.dump` | 4410553 | `2e31601dee23bb4c250b918298b328236c16e9124d22b845ec0a42de7e72ff8a` |

## Automated tests

### API (host pytest — not claimed as sole container proof)

```bash
cd services/api
TYPESENSE_ENABLED=0 TEMPORAL_ENABLED=0 HIREASIAN_DISABLE_RATE_LIMIT=1 HIREASIAN_OPS_TOKEN=test-ops-token uv run pytest -q
```

**Result: 151 passed, 1 skipped** (39.26s)

Focused Phase 16 coverage included in that run / prior focused runs:
- `tests/test_phase16_ops_interviews.py` — ends_at validation, org interview list, candidate note hiding, ops approve/reject without hard delete
- `tests/test_phase15_interviews_export.py`
- `tests/test_auth_refresh.py`

### Mobile

```bash
cd apps/mobile && pnpm test && pnpm typecheck
```

**Result: 21 passed** (vitest) · **typecheck exit 0**  
Includes `lib/auth-refresh.test.ts` (single-flight refresh, failure clears session).

**Device limitation:** iOS/Android SecureStore paths are code-implemented; **not** verified on physical devices or simulators in this phase. Web path uses `sessionStorage` by design.

## Live container checks

| Check | Result |
| --- | --- |
| Health | 200 |
| Alembic | `20261202_0021 (head)` |
| `GET /ops/organizations/deletion-requests` (ops token) | 200, empty queue honest |
| Model fields present in container | `ends_at`, `assigned_to` |

## Browser / device evidence

| Surface | Result |
| --- | --- |
| `/ops` | HTTP 200; ops token form present (compiled) |
| `/ops/deletion-requests` | HTTP 200; filters + honest “no hard-delete” copy |
| `/employer/interviews` | HTTP 200; unsigned users redirected to employer sign-in |
| `/employer/login` | HTTP 200 (desktop SSR verified) |
| Signed-in employer calendar UAT | **Not completed** this pass (auth required) |
| Ops decide interactive UAT | **Partial** — API live verified; browser tool interrupted by local Next restart |
| Native SecureStore | **Not device-verified** |

## Product safety checks

| Check | Status |
| --- | --- |
| No fake calendar invitation delivery | Pass |
| No hard org delete from ops UI/API | Pass |
| No Resend calls without key | Pass (key empty → blocked) |
| No AI provider calls | Pass |
| No tokens in AsyncStorage | Pass (secure-storage / sessionStorage) |
| No volume wipe / destructive recovery | Pass |
