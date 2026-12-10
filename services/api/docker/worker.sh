#!/bin/sh
set -e
echo "OpenJobClaw worker: outbox + ingestion scheduler loop"
echo "INGESTION_SCHEDULER_ENABLED=${INGESTION_SCHEDULER_ENABLED:-0}"
HEARTBEAT_PATH="${WORKER_HEARTBEAT_PATH:-/tmp/hireasian-worker-heartbeat}"
# Compose note: mount a volume or probe this file / GET /api/v1/ops/outbox/stats for worker health.

while true; do
  date -u +"%Y-%m-%dT%H:%M:%SZ worker alive" > "$HEARTBEAT_PATH" 2>/dev/null || true
  python - <<'PY' || true
from app.db import make_engine, SessionLocal
from app.platform.outbox_poller import publish_pending_outbox
from app.modules.ingestion.scheduler import run_scheduler_tick, scheduler_enabled
from app.modules.autonomous_apply.queue import drain_queue

session = SessionLocal(bind=make_engine())
try:
    n = publish_pending_outbox(session)
    if n:
        print(f"outbox published={n}", flush=True)
    apply_result = drain_queue(session)
    if apply_result.get("processed"):
        print(f"autonomous_apply processed={apply_result.get('processed')}", flush=True)
finally:
    session.close()

if scheduler_enabled():
    result = run_scheduler_tick()
    if not result.get("skipped") and result.get("attempted"):
        print(
            f"ingestion_tick attempted={result.get('attempted')} "
            f"succeeded={result.get('succeeded')}",
            flush=True,
        )
PY
  sleep "${OUTBOX_FLUSH_SECONDS:-10}"
done
