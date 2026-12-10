#!/usr/bin/env bash
# Lab dependency vulnerability scan — reports findings; does not auto-remediate.
# Exit 0 when tools unavailable (document skip). Exit 1 on high/critical when tools ran.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
FAILED=0
RAN=0

echo "== OpenJobClaw dependency audit =="

if command -v uv >/dev/null 2>&1; then
  RAN=1
  echo "-- API (pip-audit) --"
  if (
    cd "$ROOT/services/api"
    uv run --with pip-audit pip-audit --progress-spinner off --skip-editable
  ); then
    echo "api: pip-audit clean"
  else
    echo "api: pip-audit reported issues or unavailable"
    # unavailable vs findings: treat non-zero as soft for API until lockfile pinned
    FAILED=1
  fi
  echo "-- Ingestion (pip-audit) --"
  if (
    cd "$ROOT/services/ingestion"
    uv run --with pip-audit pip-audit --progress-spinner off --skip-editable
  ); then
    echo "ingestion: pip-audit clean"
  else
    echo "ingestion: pip-audit reported issues or unavailable"
    FAILED=1
  fi
else
  echo "uv not found — Python audit SKIP"
fi

if command -v pnpm >/dev/null 2>&1; then
  RAN=1
  echo "-- JS workspace (pnpm audit --prod --audit-level=high) --"
  set +e
  (cd "$ROOT" && pnpm audit --prod --audit-level=high)
  AUDIT_EC=$?
  set -e
  if [[ "$AUDIT_EC" -eq 0 ]]; then
    echo "js: no high/critical in prod deps"
  else
    echo "js: pnpm audit exit=$AUDIT_EC (findings or network)"
    FAILED=1
  fi
else
  echo "pnpm not found — JS audit SKIP"
fi

if [[ "$RAN" -eq 0 ]]; then
  echo "No audit tools ran — treat as BLOCKED for production sign-off."
  exit 0
fi

if [[ "$FAILED" -eq 1 ]]; then
  echo "AUDIT_RESULT=findings"
  exit 1
fi
echo "AUDIT_RESULT=clean"
exit 0
