# 13 Tests and CI

10/10 means every core flow has a test that would fail if it broke, CI runs them all on every
push, and CI is green.

## What 10 looks like
- CI covers API, ingestion, mobile (tsc + vitest), web (tsc + lint + Playwright).
- End-to-end test for: resume upload -> match -> swipe -> application row -> outcome.
- No skipped tests without a reason; flaky tests fixed, not retried.

## How to look
1. Read `.github/workflows/ci.yml`; check each app is covered.
2. `gh run list --limit 5` for recent CI status (read-only).
3. List skipped tests (`pytest -rs`) and decide fix or delete.

## Open gaps
- Done 2026-12-09: web lint runs in CI (0 errors today, so it passes; fails on any new error).
  11 react-hooks/exhaustive-deps warnings left on purpose: fixing `load` deps blindly can loop fetches.
- Blocked (same approval as domain 08): web Playwright. apps/web has 2 smoke specs + config but
  @playwright/test is not a dependency, and the specs skip in CI without NEXT_PUBLIC_E2E_BASE_URL.
  To do once the web dev server is allowed: add the dev dep, `next build && next start` in CI,
  set the base URL, install Chromium, remove the CI skip. Can't verify locally until then.
- 5 CI changes this run are untested on GitHub (Postgres job, alembic check, Chromium, web lint,
  audit gate): the first push will show whether they're green.
- Done 2026-12-09: the 5 refresh-token concurrency tests (skipped on SQLite) pass on Postgres 16
  locally; CI's API job now has a Postgres service that runs migrations and these tests.
  Not yet seen green on GitHub (needs a push).
- Done 2026-12-09: CI installs the browser extra and Chromium; the 3 form-submit tests fail (not skip)
  under CI if Chromium is missing. Not yet seen passing with Chromium: confirm on the next CI run.
- 1 skip left: live Groq smoke test (needs GROQ_API_KEY, fine to skip in CI).
- Done 2026-12-09: `alembic check` runs in CI on Postgres (fails on any model/migration drift).
- 2026-12-09: every remaining gap here waits on the user (web dev server OK, or a push to see CI).
