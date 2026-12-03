# Phase 22 — Implementation Plan

**Based on:** `PHASE_22_BASELINE.md`  
**Constraint:** Additive only; preserve dirty working tree; no paid AI; no live external applies/emails.

## Decisions

1. **Reuse** Phase 21 orchestrator, consent, adapters, queue, tracker labels — extend, don’t fork.
2. **No new application engine.** Add `submission_unknown` to existing status set (string column — **no DB migration required** unless we add audit columns).
3. **External partner adapter:** remain **BLOCKED** (no authorised sandbox/credentials). Contract tests only.
4. **Campaigns:** improve queue UX + campaign list/read; full campaign builder UI only if filters already stored — ship **preview/list/pause** tied to existing API, not a fake builder.
5. **Autonomous enqueue:** require authenticated candidate (`get_current_candidate`) when mode is autonomous — fix device-only footgun.
6. **CI:** GitHub Actions workflow; claim “configured locally” until remote run verified.

## File change map

### Backend (P0)
| File | Change |
| --- | --- |
| `modules/applications/status.py` | Add `submission_unknown` |
| `modules/autonomous_apply/orchestrator.py` | Consent re-check pre-submit; uncertain outcome; stale snapshot policy; cancel rules |
| `modules/autonomous_apply/policy.py` | Missing salary ≠ salary floor; clearer reasons |
| `api/v1/swipes.py` | Autonomous enqueue only with Bearer candidate |
| `api/v1/autonomous_apply.py` | Richer queue payload; cancel single app; campaign pause |
| `api/v1/admin_ops.py` or marketplace | Corridor inventory read-only report |
| `modules/matching/eval_cases.py` + generate | Corridor/honesty cases |
| `tests/test_phase22_*.py` | Consent/queue/safety/IDOR scenarios |

### Mobile (P0/P1)
| File | Change |
| --- | --- |
| `app/settings.tsx` | Link to autonomous apply; remove fake-only misleading bits where easy |
| `app/autonomous-apply/index.tsx` (new) | Mode, consent, pause, revoke, limits, capabilities |
| `app/autonomous-apply/consent.tsx` (new) | Explicit confirmation |
| `app/autonomous-apply/queue.tsx` (new) | Queue/activity |
| `app/(tabs)/profile.tsx` | Entry to autonomous apply |
| `app/job/[id].tsx` | Autonomous availability disclosure |
| `lib/applications/tracker.ts` | `submission_unknown` label |
| `lib/autonomous-apply/*.ts` (new) | API client helpers |
| Vitest | Consent/queue render helpers / client |

### CI / docs (P0/P1)
| File | Change |
| --- | --- |
| `.github/workflows/ci.yml` | pytest + mobile vitest/tsc + web build |
| `docs/operations/PHASE_22_*.md` | Required deliverables |
| `docs/architecture/AUTONOMOUS_APPLY_PHASE_22.md` | State machine / safety |

## Migration

- Prefer **no** Alembic revision if only status enum strings change.
- If we need `execution.consent_checked_at` only inside JSON — no migration.
- Add `20261202_0023` only if a new column is unavoidable (avoid unless necessary).

## Sequence

1. Backend safety + tests — **done**  
2. Mobile consent/queue wired to APIs — **done**  
3. CI workflow — **added** (remote run pending)  
4. Discover/job/tracker polish — **job detail channel + salary honesty; tracker labels**  
5. Matching cases + corridor report — **done**  
6. Provider decision = BLOCKED — **confirmed**  
7. Regression + docs — **done**  

## Completion note (2026-12-02)

No Alembic `0023`. External adapters remain BLOCKED. See `PHASE_22_TEST_REPORT.md` and `PHASE_22_RELEASE_READINESS.md`.

## Risks

| Risk | Mitigation |
| --- | --- |
| Breaking Phase 21 E2E | Keep hireasian path; extend tests |
| Dirty tree conflicts | Touch only listed files; new files preferred |
| Over-claiming CI on remote | Document “workflow added; remote run not verified” |
