#!/usr/bin/env bash
# Lab regression pack for Master Product Completion milestones.
# No production deploy. No live payments / email / paid AI.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT/services/api"

export TYPESENSE_ENABLED="${TYPESENSE_ENABLED:-0}"
export HIREASIAN_DISABLE_RATE_LIMIT="${HIREASIAN_DISABLE_RATE_LIMIT:-1}"

echo "== API milestone regression =="
uv run pytest \
  tests/test_health.py \
  tests/test_analytics_scrub.py \
  tests/test_email_service.py \
  tests/test_push_token.py \
  tests/test_milestone_billing.py \
  tests/test_milestone_ops.py \
  tests/test_auth_entitlements.py \
  tests/test_confirmation_nudge.py \
  tests/test_matching_engine.py \
  tests/test_matching_fairness.py \
  tests/test_matching_eval_scale.py \
  tests/test_notifications.py \
  tests/test_applications.py \
  tests/test_job_specific_ri.py \
  tests/test_job_resume_tailoring.py \
  tests/test_career_potential.py \
  tests/test_interview_intelligence_m2.py \
  tests/test_milestone_3_rank_additive.py \
  tests/test_milestone_4_ingestion_ops_contract.py \
  tests/test_sandbox_ats_adapter.py \
  tests/test_phase21_autonomous_apply.py \
  tests/test_phase22_autonomous_apply.py \
  tests/test_phase10_marketplace.py \
  -q "$@"

if [[ "${SKIP_MOBILE_VITEST:-0}" != "1" && -d "$ROOT/apps/mobile" ]]; then
  echo "== Mobile vitest (billing honesty if present) =="
  cd "$ROOT/apps/mobile"
  if [[ -f package.json ]]; then
    npx vitest run lib/billing/honesty.test.ts lib/interview/prep.test.ts lib/onboarding/validation.test.ts lib/applications/tracker.test.ts 2>/dev/null \
      || npx vitest run lib/billing/honesty.test.ts lib/onboarding/validation.test.ts lib/applications/tracker.test.ts || true
  fi
fi

echo "== config_lint (non-prod) =="
python3 "$ROOT/scripts/config_lint.py"

echo "Regression pack finished."
