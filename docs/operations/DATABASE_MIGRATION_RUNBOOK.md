# Database migration runbook

Migrations live in `services/api/alembic/versions/`.

## Apply (Compose API container)

```bash
docker compose --env-file .env.docker exec api alembic upgrade head
```

Or from host against published Postgres (with correct `DATABASE_URL`):

```bash
cd services/api
DATABASE_URL='postgresql+psycopg://hireasian:hireasian@127.0.0.1:5432/hireasian' \
  uv run alembic upgrade head
```

## Verify

```bash
docker compose --env-file .env.docker exec api alembic current
```

## Rules

- Prefer additive migrations.
- Do not drop production data casually.
- Tests use SQLite `create_all` and may not exercise every Alembic revision — still ship revisions for Postgres.
- Latest non-AI auth work: `20261202_0016_auth_tokens_email_verified` (auth_tokens + `email_verified_at`).
