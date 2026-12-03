# Phase 22 — Capability matrix

Classification key:
- **Implemented and tested**
- **Implemented, not fully tested**
- **Partially implemented**
- **Mocked/stubbed**
- **Blocked by credentials or authorisation**
- **Not implemented**

| Capability | Status | Notes |
| --- | --- | --- |
| Assisted apply default | Implemented and tested | New candidates `assisted` |
| Explicit autonomous consent | Implemented and tested | API + mobile confirmation |
| Consent version / timestamp / audit | Implemented and tested | `consent_version`, `terms_version`, `granted_at` |
| Revoke consent | Implemented and tested | Cancels pending; keeps submitted |
| Pause / resume | Implemented and tested | API; mobile controls |
| Pre-submit consent re-check | Implemented and tested | Orchestrator `_submit` |
| Autonomous swipe enqueue (Bearer) | Implemented and tested | Device-only cannot enqueue |
| Queue visibility (status, channel, match, resume snap) | Implemented and tested | API + mobile queue screen |
| Cancel before submit | Implemented and tested | |
| Block cancel after submit / unknown | Implemented and tested | |
| Duplicate application prevention | Implemented and tested | Unique constraints + policy |
| Concurrent ATS duplicate handling | Implemented and tested | IntegrityError → duplicate |
| Closed / inactive job block | Implemented and tested | |
| Stale job policy | Implemented and tested | Phase 21 freshness |
| Missing salary ≠ floor | Implemented and tested | Policy reason code |
| Stale resume → review | Implemented, not fully tested | Code path + unit coverage light |
| `submission_unknown` + no blind retry | Implemented and tested | |
| HireAsian in-platform autonomous | Implemented and tested | Phase 21 E2E green in suite |
| Greenhouse submission | Blocked by credentials or authorisation | Contract/fixture only |
| Lever submission | Blocked by credentials or authorisation | Contract/fixture only |
| Ashby / SmartRecruiters | Not implemented | Not activated |
| Browser automation | Mocked/stubbed | Explicit stub |
| Campaign create/list | Partially implemented | API exists; no full builder UI |
| Campaign job-selection worker | Partially implemented | Not complete auto-campaign runner |
| Corridor inventory ops report | Implemented and tested | Live Compose verified |
| Matching honesty eval cases | Implemented and tested | Synthetic labeled |
| CI workflow | Implemented, not fully tested | File present; remote run not verified |
| Mobile consent UX polish | Implemented, not fully tested | Typecheck + unit; no device E2E |
| Discover / job detail channel disclosure | Implemented, not fully tested | Job detail hint + salary honesty |
| Resume intelligence Rezi-level pass | Partially implemented | Existing resume flow preserved; light polish only |
| Paid AI features | Not implemented | Founder deferred spend |
| Real transactional email in tests | Not implemented | Mocked / not sent |
