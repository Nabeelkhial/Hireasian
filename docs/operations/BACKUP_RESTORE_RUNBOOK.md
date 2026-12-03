# Postgres backup & restore runbook

**Lab note:** This documents the drill. Executing against managed staging/prod is **ops-owned**.

## Backup (example)

```bash
# Logical dump (replace URL)
pg_dump "$DATABASE_URL" --format=custom --file="hireasian-$(date -u +%Y%m%dT%H%M%SZ).dump"
```

Compose local volume snapshot: stop writers → copy Postgres data dir → restart.

## Restore drill

1. Provision an empty database (never overwrite prod without change ticket).
2. `pg_restore --clean --if-exists -d "$RESTORE_DATABASE_URL" hireasian-….dump`
3. `cd services/api && uv run alembic -c alembic.ini current` — expect head or known revision.
4. Smoke: `GET /api/v1/health/ready`, candidate register, jobs list.
5. Record: dump id, time UTC, operator, pass/fail — **no secrets in the log**.

## RPO / RTO targets (proposed)

| Env | RPO | RTO |
| --- | --- | --- |
| Staging | 24h | 4h |
| Production | ≤1h (PITR if available) | ≤1h |

## Checklist status

- [x] Runbook written
- [ ] Staging restore drill executed and recorded
- [ ] Prod PITR / snapshot policy confirmed with host
