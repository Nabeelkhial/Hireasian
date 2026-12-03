# Alembic migration rollback strategy

## Rules

1. Prefer **forward-fix** migrations over irreversible data drops.
2. Every destructive change needs an explicit `downgrade()` that restores schema (data loss must be called out).
3. Never edit an already-applied revision on shared environments — add a new revision.
4. Take a DB snapshot before applying on staging/prod.

## Lab procedure

```bash
cd services/api
uv run alembic -c alembic.ini current
uv run alembic -c alembic.ini history | head
# Apply
uv run alembic -c alembic.ini upgrade head
# Roll back one revision (schema only — verify data impact first)
uv run alembic -c alembic.ini downgrade -1
```

## Staging drill (required before prod)

1. Snapshot Postgres.
2. `upgrade head` on a copy.
3. Run API smoke (health, auth register, jobs list).
4. `downgrade -1` (or to last known good).
5. Confirm app still boots or document breakage.
6. Restore from snapshot if needed.

**Status:** Documented — staging restore drill remains **ops-owned** (no staging DB in this lab loop).
