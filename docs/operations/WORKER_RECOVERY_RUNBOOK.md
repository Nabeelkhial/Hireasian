# Worker recovery runbook

## Role

`worker` runs background tasks (outbox flush, optional ingestion scheduler). It shares the API image.

## Health

```bash
docker compose --env-file .env.docker ps worker
docker compose --env-file .env.docker logs worker --tail 100
```

## Restart (non-destructive)

```bash
docker compose --env-file .env.docker restart worker
```

## Stuck outbox

Inspect pending outbox rows via ops/SQL (staging only). Prefer replaying failed handlers after fixing the underlying provider (email/LLM). Do not mark events `sent` without provider evidence.

## Ingestion

See `INGESTION_SCHEDULER_RUNBOOK.md` and `JOB_INGESTION_OPERATIONS.md`.
