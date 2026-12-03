# Phase 21 — Autonomous Application Agent

**Updated:** 2026-12-02  
**Scope:** Single-swipe autonomous apply architecture + implementation (controlled adapters)  
**AI:** No live Groq/Qwen calls required — deterministic prepare + existing tailor workflow  
**Production:** Not declared ready

## Summary

HireAsian can now, **with explicit consent**, turn an eligible swipe into a queued autonomous application, prepare a snapshot/answers without fabricating facts, and submit through the **HireAsian in-platform adapter** with honest evidence-backed `applied` status.

Greenhouse/Lever/browser paths are registered with honest capability flags — live partner submit remains **EXTERNALLY BLOCKED** without per-employer credentials. Assisted apply remains the default.

## Classification

| Item | Status |
| --- | --- |
| Phase 0 audit + Phase 1 design docs | **IMPLEMENTED** |
| Consent + revoke + mode preference | **IMPLEMENTED AND TESTED** |
| Policy engine + ineligibility reasons | **IMPLEMENTED AND TESTED** |
| Swipe → enqueue (consent-gated) | **IMPLEMENTED AND TESTED** |
| Preparation + immutable snapshot | **IMPLEMENTED AND TESTED** |
| Adapter registry + contract | **IMPLEMENTED AND TESTED** |
| HireAsian in-platform submit E2E | **IMPLEMENTED AND TESTED** |
| Greenhouse/Lever fixtures + auth_missing | **IMPLEMENTED AND TESTED** |
| Browser adapter CAPTCHA-stop stub | **IMPLEMENTED** (not auto-selected) |
| Worker queue drain | **IMPLEMENTED** (worker.sh) |
| Campaigns CRUD (storage) | **IMPLEMENTED AND TESTED** (selection loop minimal) |
| Ashby/SmartRecruiters live submit | **NOT IMPLEMENTED** |
| Live Greenhouse/Lever HTTP submit | **EXTERNALLY BLOCKED** |
| Full mobile opt-in UX screens | **PARTIAL** (tracker labels; API ready) |
| Production deploy / audit | **NOT IN SCOPE** |

## Migration

- `20261202_0022_autonomous_apply` — consents, campaigns, attempts, application/candidate columns

## API endpoints

| Method | Path |
| --- | --- |
| GET | `/api/v1/autonomous-apply/capabilities` |
| GET/PUT | `/api/v1/autonomous-apply/consent` |
| POST | `/api/v1/autonomous-apply/consent/revoke` |
| PUT | `/api/v1/autonomous-apply/preferences` |
| POST | `/api/v1/autonomous-apply/pause` \| `/resume` \| `/cancel-pending` |
| GET | `/api/v1/autonomous-apply/queue` |
| POST | `/api/v1/autonomous-apply/applications/{id}/process` \| `/retry` |
| GET | `/api/v1/autonomous-apply/eligibility/{job_id}` |
| GET/POST | `/api/v1/autonomous-apply/campaigns` |

Swipe `POST /api/v1/swipes` may return `autonomous_apply` when mode+consent allow. Undo cancels cancelable autonomous rows for that job.

## Reused

- Applications unique (device, job), quota consume/refund, tailor workflow, employer ATS models, outbox, worker loop, 48h freshness, honesty rules (no CAPTCHA, no fabricated work-auth, Applied needs evidence)

## Security findings

- Swipe alone never authorizes submit
- Work authorization must be explicit on consent
- Sensitive schema fields force `needs_candidate_review`
- Partner adapters refuse live submit without keys / sandbox flags
- Browser adapter never auto-selected; returns `blocked_by_provider`

## External credential requirements

| Need | Purpose |
| --- | --- |
| Per-board Greenhouse Job Board API key | Live Greenhouse submit |
| Lever account API key | Live Lever submit |
| Ashby / SmartRecruiters org credentials | Activate those adapters |
| Candidate Resend domain (separate) | Email confirm webhook production |

## Remaining blockers

1. Partner ATS keys per employer board  
2. Richer mobile consent UX (API exists)  
3. Campaign job-selection worker beyond stored campaign filters  
4. Playwright browser worker (stub only)  
5. Founder authorization for live LLM answer generation  

## Acceptance

Controlled E2E proven in pytest: consent → autonomous mode → swipe eligible HireAsian employer job → process → `applied` with ATS `provider_reference`.

**Not** a universal auto-apply system.
