#!/usr/bin/env bash
# SQA gate: the same checks CI runs, in one local command. Any red gate fails the run.
# Usage: scripts/sqa.sh            (all gates)
#        SQA_SKIP_AUDIT=1 scripts/sqa.sh   (skip network dependency audit)
set -uo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
export TYPESENSE_ENABLED=0 HIREASIAN_DISABLE_RATE_LIMIT=1 HIREASIAN_OPS_TOKEN=test-ops-token
declare -a RESULTS=()
FAIL=0

gate() {
  local name="$1"; shift
  echo "== $name =="
  if (cd "$ROOT" && "$@"); then RESULTS+=("PASS  $name"); else RESULTS+=("FAIL  $name"); FAIL=1; fi
}

gate "api pytest"         bash -c "cd services/api && uv run pytest -q --tb=short"
gate "api alembic heads"  bash -c "cd services/api && uv run alembic -c alembic.ini heads >/dev/null"
gate "ingestion pytest"   bash -c "cd services/ingestion && uv run pytest -q --tb=short"
gate "config lint"        python3 scripts/config_lint.py
gate "tokens tests"       bash -c "cd packages/tokens && npx vitest run"
gate "mobile typecheck"   bash -c "cd apps/mobile && npx tsc --noEmit -p ."
gate "mobile vitest"      bash -c "cd apps/mobile && npx vitest run"
gate "web typecheck"      bash -c "cd apps/web && npx tsc --noEmit"
[[ "${SQA_SKIP_AUDIT:-0}" == "1" ]] || gate "dependency audit" bash scripts/dependency_audit.sh

echo; echo "== SQA summary =="; printf '%s\n' "${RESULTS[@]}"
exit $FAIL
