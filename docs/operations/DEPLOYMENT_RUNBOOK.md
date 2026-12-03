# Deployment runbook (Compose / staging)

**Scope:** Local Docker Compose and staging-like deploys. Not a production-readiness claim.

## Services

| Service | Role | Port |
| --- | --- | --- |
| `api` | FastAPI | 8000 |
| `worker` | Background / outbox / ingestion helpers | — |
| `postgres` | Primary DB | 5432 |
| `redis` | Cache / coordination | 6379 |
| `typesense` | Search index | 8108 |

Frontend (`:3000`) and Expo (`:8081`) are typically run on the host and are **not** required for API health.

## Deploy API-only change

```bash
cd /path/to/HireAsian
# Set secrets in .env.docker without printing them
docker compose --env-file .env.docker build api
docker compose --env-file .env.docker up -d api
curl -s http://127.0.0.1:8000/api/v1/health
```

Preserve healthy web/Expo processes unless they must change.

## Rollback

```bash
docker compose --env-file .env.docker images api
# Re-tag / redeploy previous image id, or:
git checkout <known-good-sha>
docker compose --env-file .env.docker build api
docker compose --env-file .env.docker up -d api
```

## Health

- `GET /api/v1/health` must return `status=ok`
- `docker compose ps` — `api` healthy

## Do not

- Force-recreate volumes casually
- Paste API keys into chat logs
- Claim production readiness from a Compose deploy
