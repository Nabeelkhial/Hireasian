# Milestone 1 — Candidate experience completion — Test Report

**Date:** 2026-12-02  
**Scope:** Paywall honesty, settings persistence, match-1.0 job explainer, salary-unknown honesty, notification prefs honesty, application confirmation nudges, autonomous Bearer enqueue  
**Production deploy:** **not performed**  
**Live payments / unauthorised email / paid AI:** **not used**

## Verification matrix

| Surface | Result | Notes |
| --- | --- | --- |
| QA entitlements production gate | **PASS** | `test_qa_entitlements_blocked_in_production` |
| Autonomous swipe without Bearer | **PASS** | `test_auth_required_for_autonomous_without_bearer` → `auth_required_for_autonomous` |
| Confirmation nudge (7-day) | **PASS** | `test_confirmation_nudge` — idempotent; status stays `submitted_unconfirmed` |
| match-1.0 engine | **PASS** | `tests/test_matching_engine.py` |
| Notifications prefs API | **PASS** | `tests/test_notifications.py` |
| Applications list | **PASS** | `tests/test_applications.py` |
| Phase 21 / 22 autonomous | **PASS** | Full suites green in this pass |
| CPI | **PASS** | `tests/test_career_potential.py` |
| JSRI / Tailor | **PASS** | `test_job_specific_ri` + `test_job_resume_tailoring` |
| Mobile UI wiring | **Code complete** | Paywall, settings, job detail, filters, applications banner, notifications prefs |
| Native / browser UAT | **Not run** | Deferred (M0-R010 residual) |

## Commands run

```bash
cd services/api && TYPESENSE_ENABLED=0 HIREASIAN_DISABLE_RATE_LIMIT=1 \
  uv run pytest \
    tests/test_auth_entitlements.py \
    tests/test_confirmation_nudge.py \
    tests/test_phase22_autonomous_apply.py \
    tests/test_phase21_autonomous_apply.py \
    tests/test_matching_engine.py \
    tests/test_notifications.py \
    tests/test_applications.py \
    tests/test_job_specific_ri.py \
    tests/test_job_resume_tailoring.py \
    tests/test_career_potential.py \
    -q
```

**Result:** 72+ passed in the combined M1-focused + regression batches above (no failures).

## Honesty behaviours shipped

1. **Paywall:** Restore explains no store restore; lab/dev may activate QA entitlements; release builds without QA flag browse without fake subscribe.  
2. **API:** `POST /entitlements/plan` returns `403 store_billing_required` when `HIREASIAN_ENV=production` unless `HIREASIAN_ALLOW_QA_ENTITLEMENTS=1`.  
3. **Job detail:** Labelled `match-1.0` block from `GET /jobs/{id}/match`; JSRI/tailor kept separate.  
4. **Discover filters:** Missing salary is a data limit, not a fit signal.  
5. **Applications:** Banner for `submitted_unconfirmed`; list endpoint emits 7-day in-app nudges; never auto-Applied.  
6. **Notifications:** Email/push preference toggles with explicit “not delivered yet” copy.  
7. **Swipes:** Device-id swipe alone cannot enqueue autonomous apply.

## Deferred / blocked

| Item | Reason |
| --- | --- |
| Real App Store / Play IAP | Milestone 8; needs store accounts |
| Email confirmation of Applied | Needs ESP (M0-R002) |
| Browser E2E UAT pack | M0-R010 residual |
| Onboarding completeness cues (M0-R016) | Thin deferral — not blocking M1 honesty exit |
| Interview Intelligence | Milestone 2 — not started |

## Human review gate

Approve Milestone 1 lab pass **or** request corrections before Milestone 2 (Interview Intelligence) or Milestone 8 (payments).
