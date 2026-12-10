# 09 Backend production readiness

10/10 means the API and workers can run in production for a year without a 3am page: correct
under concurrency, migrations safe, config validated, background work idempotent.

## What 10 looks like
- Alembic migrations match models; `alembic heads` single head; no autogenerate drift.
- Prod config refuses defaults (`scripts/config_lint.py`), CORS and secrets correct.
- Workers (outbox, autonomous queue, ingestion) are idempotent, retried with backoff, and have
  dead-letter handling.
- Rate limits on auth and public endpoints; pagination on every list endpoint.
- Health and readiness endpoints check DB and queue.

## How to look
1. `cd services/api && uv run alembic -c alembic.ini check` (or autogenerate dry run) for drift.
2. grep routes for list endpoints without limits, and `session.commit()` inside loops.
3. Read `docs/audit/MASTER_RELEASE_BLOCKERS.md` and take the top open item.

## How to run the drift check (no Docker needed)
`initdb` a throwaway cluster in the scratchpad with `LANG=C LC_ALL=C ... --locale=C`, start it on port
55432, `createdb -E UTF8 -T template0 drift`, then `DATABASE_URL=postgresql+psycopg://loop@localhost:55432/drift
uv run alembic -c alembic.ini upgrade head && ... check`. Stop and delete the cluster afterwards.

## Open gaps
- Done 2026-12-09: all migrations apply on fresh Postgres 16. alembic/env.py now imports the outbox
  model; before, `--autogenerate` would have generated a DROP of the outbox table.
- Done 2026-12-09: models now declare the schema exactly as migrated (named UNIQUE constraints,
  interview and screening indexes); `alembic check` is clean on Postgres 16 and runs in CI.
- Worker loop in dev is a shell `while` loop; confirm the production scheduler path is documented and tested.
- Release blockers cross-checked 2026-12-09 (docs/audit/MASTER_RELEASE_BLOCKERS.md): RB-03 CI closed;
  RB-01 secrets/monitoring/backups sits in 12 (blocked on Sentry/alerts); RB-10 freshness in 07/12;
  RB-13 journey evidence in 13. Not tracked anywhere until now, all need the user:
  - RB-02 + RB-14 email delivery: a real email provider (account + domain) so sign-in mail, Applied
    confirmations and employer invites actually send. Today a dev sink only. Blocked: user.
  - RB-04 payments: real in-app purchase products, or ship store builds browse-only with the paywall off.
    Blocked: user decision.
  - RB-11/12 employer-owned jobs and partner ATS submit: need an employer partner. Blocked: user.
