# HireAsian on Docker Desktop (Mac)

Run the candidate stack in containers on your Mac. Host ports:

| Service | URL |
| --- | --- |
| API | http://localhost:8000/api/v1/health |
| Web | http://localhost:3000 |
| Typesense | http://localhost:8108 |
| Expo web (profile) | http://localhost:8081 |
| Temporal UI (profile) | http://localhost:8088 |

## Prerequisites

- [Docker Desktop for Mac](https://www.docker.com/products/docker-desktop/) running
- ~4 GB RAM free for the default stack (add Temporal/mobile profiles as needed)

## Start (API in Docker)

```bash
cd /path/to/HireAsian

# Core API stack — FastAPI runs in Docker
docker compose --env-file .env.docker up -d --build postgres redis typesense api worker

# Optional public Next site
docker compose --env-file .env.docker --profile web up -d --build

# Optional Expo candidate web
docker compose --env-file .env.docker --profile mobile up -d --build

# Optional Temporal + UI + Temporal worker
docker compose --env-file .env.docker --profile temporal up -d --build
```

Check:

```bash
docker compose ps
curl -s http://localhost:8000/api/v1/health
curl -s http://localhost:8000/api/v1/ops/stack
curl -s http://localhost:8000/api/v1/jobs | head
```

## Logs

```bash
docker compose logs -f api worker
```

## Stop / reset

```bash
docker compose --profile mobile --profile temporal down

# Wipe volumes (DB + Typesense + uploads)
docker compose --profile mobile --profile temporal down -v
```

## Notes

- API seeds 3 sample jobs on first boot and best-effort indexes Typesense.
- Browser apps call `http://localhost:8000` (published port), not the Docker service hostname.
- Mobile physical devices need your Mac LAN IP in `EXPO_PUBLIC_API_URL` instead of `localhost`.
- `TEMPORAL_ENABLED` stays `0` in `.env.docker` unless you start the `temporal` profile and set it to `1` for the API service.
