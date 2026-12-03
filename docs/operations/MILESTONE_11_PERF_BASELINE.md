# Milestone 11 — Performance baseline (lab)

**Date:** 2026-12-02

## Worker health signals

1. **Heartbeat file** — `services/api/docker/worker.sh` writes `WORKER_HEARTBEAT_PATH` (default `/tmp/hireasian-worker-heartbeat`) each loop.
2. **Outbox stats** — `GET /api/v1/ops/outbox/stats` (ops token) returns pending/published/failed counts.
3. **Compose** — Worker service has no HTTP healthcheck today; probe heartbeat volume mount or call outbox stats from ops. API healthcheck remains `GET /api/v1/health`.

## Existing baselines

- `docs/marketplace/MARKETPLACE_PERFORMANCE_REPORT.md`
- `services/api/scripts/benchmark_marketplace.py`

## Deferred

- N+1 audit across employer dashboards at scale
- Temporal default-on (M0-R075)