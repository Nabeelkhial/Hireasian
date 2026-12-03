# Autonomous Apply — Phase 22

Extends Phase 21. Assisted apply remains the default. A swipe is never consent.

## Consent lifecycle

1. New candidates start in `application_mode=assisted` with no active consent.
2. Candidate opens mobile **Autonomous apply** → explicit confirmation screen.
3. `PUT /api/v1/autonomous-apply/consent` records `consent_version`, `terms_version`, `granted_at`, channels, limits, work-authorisation instructions (never inferred).
4. Optional `enable_autonomous_mode` flips mode to `autonomous`.
5. `POST .../consent/revoke` sets `revoked_at`, returns mode to assisted, cancels cancelable queued work, leaves submitted applications + evidence intact.
6. Pause/resume via `POST .../pause` and `POST .../resume` (resume requires active consent).

## Pre-submit enforcement

Immediately before provider submit (`orchestrator._submit`):

- Re-check active consent, mode, and pause flag.
- Re-check job `is_active`.
- Compare live resume hash to snapshot; material change → `needs_candidate_review` (no submit).
- Record `consent_id_at_submit` and `consent_checked_at` in `execution`.

Queue-time consent alone is insufficient.

## State machine (additions)

| Status | Meaning |
| --- | --- |
| `submission_unknown` | Provider timed out after possible accept — **no blind retry** |
| Existing Phase 21 statuses | Unchanged (`queued` → `preparing` → `ready`/`needs_candidate_review` → `submitting` → `applied` / failures) |

Non-cancelable after submit includes: `applied`, `submitted_unconfirmed`, `submitting`, `submission_unknown`.

## Queue safety & idempotency

- Unique `(device_id, job_id)` on applications.
- Unique `(organization_id, job_id, candidate_id)` on ATS rows.
- HireAsian in-platform adapter maps `IntegrityError` → `duplicate` (concurrent workers).
- Attempt rows use idempotency keys `apply:{application_id}:{attempt_no}`.
- Autonomous swipe enqueue requires Bearer JWT (device-only swipe cannot enqueue).

## Policy honesty

- Missing job salary **never** satisfies a salary floor → `salary_unknown_cannot_satisfy_floor`.
- Work authorisation must be explicit on consent; never inferred from nationality/residence.
- Closed / stale / unsupported adapters → not submitted.

## Uncertain outcomes

If adapter returns `error_class=ambiguous_timeout`:

1. Attempt authorised `retrieve_submission_status` only when a provider reference exists.
2. Otherwise set `submission_unknown`, set `retry_blocked=uncertain_outcome`.
3. `POST .../retry` rejects `submission_unknown`.

## Provider contracts

| Adapter | Submission | Phase 22 status |
| --- | --- | --- |
| `hireasian_inplatform` | Yes (employer-owned jobs) | Implemented & tested |
| `greenhouse` | No | BLOCKED — needs employer Job Board API key + sandbox |
| `lever` | No | BLOCKED — needs authorised credentials |
| Browser stub | No | Stub only — not a working integration |

Ashby / SmartRecruiters: not activated.

## Candidate UI

- `/autonomous-apply` — mode, consent, pause, revoke, capabilities
- `/autonomous-apply/consent` — affirmative confirmation (not buried in ToS)
- `/autonomous-apply/queue` — statuses, match hints, channel, resume snapshot, cancel
- Profile / Settings / Job detail entry points

## What we do not claim

- Universal auto-apply across the marketplace
- CAPTCHA/MFA bypass
- External ATS submission without employer authorisation
- That revocation undoes an employer-accepted application
