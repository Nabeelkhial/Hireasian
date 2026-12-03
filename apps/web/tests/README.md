# Employer Playwright (optional)

Smoke tests are **not** required for CI. They skip when:

- `NEXT_PUBLIC_SKIP_E2E=1`, or
- CI without `NEXT_PUBLIC_E2E_BASE_URL`, or
- the Next dev server is not running.

## Run locally

```bash
cd apps/web
pnpm add -D @playwright/test   # first time only
NEXT_PUBLIC_E2E_BASE_URL=http://127.0.0.1:3000 pnpm exec playwright test
```

Start `pnpm dev` in another terminal before running tests.