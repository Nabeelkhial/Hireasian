# Milestone 1 — Candidate experience completion (lab)

**Status:** Implementation complete · awaiting human review  
**Report:** `MILESTONE_1_TEST_REPORT.md`

## What changed

| Area | Change |
| --- | --- |
| Entitlements | `qa_entitlements_allowed()` — production blocks `POST /entitlements/plan` unless explicit QA flag |
| Mobile billing | `lib/billing/honesty.ts` + paywall Restore / lab CTA honesty |
| Settings | Share-resume API toggle; salary + AI prefs persisted (AsyncStorage + profile best-effort); export size clarity |
| Job detail | Fetches `/jobs/{id}/match`; labelled match-1.0 explainer; JSRI/tailor remain separate |
| Discover | Salary filter note: undisclosed pay ≠ match |
| Applications | Unconfirmed banner; list side-effect creates 7-day in-app confirmation nudges |
| Notifications | Email + push preference toggles with “not delivered yet” copy |
| Autonomous | Regression: swipe without Bearer → `auth_required_for_autonomous` |

## Preserved

match-1.0 · RI · JSRI · tailor-1.0.0 · CPI cp-2.0.0 · Phase 21/22 · no production deploy

## Not in this milestone

Interview Intelligence · real IAP · ESP email · browser UAT pack · onboarding completeness cues (M0-R016)
