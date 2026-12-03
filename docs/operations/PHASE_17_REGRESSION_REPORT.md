# Phase 17 — Regression report

**Updated:** 2026-12-02  
**AI calls:** None  
**Production readiness:** Not declared  
**Final production audit:** Not run

## Environment (post-UAT)

| Service | Status |
| --- | --- |
| API Compose | Healthy · Alembic **`20261202_0021`** |
| Postgres / Redis / Typesense / worker | Preserved |
| Employer web `:3000` | Restored after UAT + build (dev server relaunched) |
| Expo `:8081` | Preserved / HTTP 200 |

## Stabilization change during Phase 17

| Change | Why |
| --- | --- |
| Removed unused `Button` import from `apps/web/src/app/ops/deletion-requests/page.tsx` | `next build` failed on `@typescript-eslint/no-unused-vars`; required for web build regression |

No feature rebuilds. Assertions not weakened.

## Automated tests

### API (host pytest)

```bash
cd services/api
TYPESENSE_ENABLED=0 TEMPORAL_ENABLED=0 HIREASIAN_DISABLE_RATE_LIMIT=1 HIREASIAN_OPS_TOKEN=test-ops-token uv run pytest -q
```

**Result: 151 passed, 1 skipped** (42.20s)  
Log: `docs/operations/evidence/phase17_api_pytest.log`

Coverage includes employer interviews, candidate note hiding, ops authorize/approve without hard delete, auth refresh.

### Mobile

```bash
cd apps/mobile && pnpm test && pnpm typecheck
```

| Suite | Result |
| --- | --- |
| vitest | **21 passed** (4 files) |
| typecheck | **exit 0** |

Logs: `phase17_mobile_vitest.log`, `phase17_mobile_tsc.log`

### Web

| Check | Result |
| --- | --- |
| `pnpm exec tsc --noEmit` | **exit 0** |
| `pnpm build` | **exit 0** after unused-import fix (hooks exhaustive-deps warnings remain; non-blocking) |

Log: `phase17_web_build.log`

### Signed-in API UAT (fixture script)

| File | Result |
| --- | --- |
| `phase17_api_uat.json` | 22 pass / 2 fail on early candidate application linkage; subsequent candidate linkage + visibility recheck **PASS** |
| `phase17_candidate_visibility_recheck.json` | **PASS** |

### Browser regression (Playwright)

| File | Result |
| --- | --- |
| `phase17_browser_uat.json` | **18 PASS / 0 FAIL** |

Routes exercised signed-in: `/employer/login`, `/employer/interviews`, `/employer/ats/[atsId]`, `/ops`, `/ops/deletion-requests` (+ cross-org negative).

## Product safety checks

| Check | Status |
| --- | --- |
| No fake calendar invitation delivery | **PASS** |
| No hard org delete from ops approve | **PASS** (`org_deleted: false`) |
| No Resend calls without key | **PASS** / integration **BLOCKED** |
| No AI provider calls | **PASS** |
| No destructive UAT deletion | **PASS** |
| Native SecureStore on device | **NOT DEVICE VERIFIED** |

## Exact counts

| Suite | Count |
| --- | --- |
| API pytest | 151 passed, 1 skipped |
| Mobile vitest | 21 passed |
| Mobile typecheck | exit 0 |
| Web typecheck | exit 0 |
| Web build | exit 0 |
| Playwright browser UAT steps | 18 passed, 0 failed |

## Limitations

- Cursor IDE browser MCP unreliable against local ports; Playwright used instead.  
- No iOS/Android simulator/device in this environment.  
- Resend not configured.  
- Candidate interview visibility verified via API, not a candidate web UI.
