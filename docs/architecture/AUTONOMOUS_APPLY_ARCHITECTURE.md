# Autonomous Apply — Architecture (Phase 21)

## Goals

Add an **application orchestrator** that turns authorized swipe intent into prepared, adapter-submitted applications — while keeping assisted apply as the default and preserving honesty.

## Component map

```
Swipe / Campaign intent
        │
        ▼
┌───────────────────┐
│  Consent Manager  │── revoked? → stop
└─────────┬─────────┘
          ▼
┌───────────────────┐
│  Policy Engine    │── ineligible? → explain + optional assisted
└─────────┬─────────┘
          ▼
┌───────────────────┐     ┌────────────────────┐
│  Orchestrator     │────▶│ Application record │
└─────────┬─────────┘     └────────────────────┘
          ▼
┌───────────────────┐
│ Prep pipeline     │  Resume selector → Answer engine → Validate
└─────────┬─────────┘
          ▼
┌───────────────────┐
│ Adapter registry  │  supports(job) → partner_api | hireasian | browser | assisted
└─────────┬─────────┘
          ▼
┌───────────────────┐
│ Execution worker  │  queue + concurrency + idempotency
└─────────┬─────────┘
          ▼
┌───────────────────┐
│ Submission verifier│── evidence? → applied : submitted_unconfirmed / failed_*
└───────────────────┘
          ▼
┌───────────────────┐
│ Audit service     │  immutable attempt log
└───────────────────┘
```

## A. Application orchestrator

**Owns:** lifecycle from intent → terminal status.  
**Inputs:** candidate_id, job_id, intent_source (`swipe`|`campaign`|`manual`), consent_id.  
**Outputs:** application_id, status transitions, enqueue tokens.  
**Rules:** one application per (owner, job); never Applied without verifier evidence.

## B. Consent manager

Stores versioned grants (see security model). Orchestrator loads active consent before any enqueue. Revocation cancels `queued`/`preparing`/`ready`/`needs_candidate_review` work that has not entered `submitting`.

## C. Candidate application profile

Read model over `Candidate` + `profile` JSON + resume facts. Exposes structured fields for policy and answer mapping. Does not invent missing facts.

## D. Resume selector

Selects candidate-approved resume artifact. Phase 21 v1: master ready resume + **immutable snapshot** (text hash, file path copy metadata, facts JSON) stored on the application/attempt. Profile edits after submit do not mutate snapshots.

## E. Answer preparation engine

Builds structured answers from verified facts + candidate-approved preferences.  
AI may rephrase only when authorized and only over verified content; offline deterministic mapper is the default while Groq is deferred.  
Emits: answers, provenance, confidence, unresolved[], validation.

## F. Application policy engine

Checks (ordered, short-circuit with reason codes):

1. Consent active + channel allowed  
2. Job active + freshness ≤48h (reuse existing constant)  
3. No existing submission / duplicate application  
4. Profile completeness minimum  
5. Resume ready  
6. Pref match (location, employment type, salary band when present)  
7. Work-auth instructions present when required by schema  
8. Quota available  
9. Adapter `supports(job)`  

Returns `eligible | ineligible` + `reasons[]`.

## G. ATS adapter registry

Provider-independent interface (see `ATS_ADAPTER_CONTRACT.md`).  
Adapters: `hireasian_inplatform`, `greenhouse`, `lever`, `ashby`, `smartrecruiters`, `browser_permitted`, `assisted_fallback`.

## H. Browser execution worker

Optional adapter. Isolated context per attempt; stop on CAPTCHA / unexpected auth / unsupported controls → `requires_human` / `blocked_by_provider`. Not universally supported.

## I. Submission verifier

Maps adapter results → statuses. Persists provider references. Ambiguous timeout → retrieve status before retry.

## J. Application audit service

Append-only attempt events: intent, policy decision, prep snapshot ids, adapter calls, responses (redacted), errors, cancellations.

## Status FSM (Phase 21)

```
queued → preparing → ready → submitting → submitted_unconfirmed → applied
                 ↘ needs_candidate_review ↔ ready
                 ↘ requires_human
                 ↘ blocked_by_provider
                 ↘ duplicate_prevented
                 ↘ failed_retryable → submitting (bounded)
                 ↘ failed_permanent
                 ↘ cancelled | revoked
```

Assisted legacy statuses remain valid: `awaiting_approval`, `approved`, `not_applied`, `withdrawn`, `expired`.

**Applied** only with evidence: provider message/application id, trusted webhook, or explicit candidate confirm for assisted/browser handoff.

## Queue design (initial)

Reuse worker process + Redis lists/streams (new keys), not ingestion locks:

- `apply:queue`  
- Per-candidate concurrency (default 1)  
- Per-provider concurrency + rate limit  
- Idempotency key: `apply:{application_id}:{attempt}`  
- DLQ: `apply:dlq`  
- Pause flag: `apply:pause:{candidate_id}`

Outbox events for analytics only until handlers exist: `application.autonomous_enqueued|prepared|submitted|failed`.

## Data additions (planned migrations)

- `autonomous_apply_consents`  
- `application_campaigns` (+ items)  
- Application columns: `application_mode`, `consent_id`, `policy_result`, `snapshot`, execution fields  
- `application_attempts` audit table  

Preserve existing `applications` rows and Alembic history; additive only (`0022+`).

## API surface (planned)

| Method | Path | Purpose |
| --- | --- | --- |
| GET/PUT | `/api/v1/autonomous-apply/consent` | Consent CRUD + revoke |
| GET/PUT | `/api/v1/autonomous-apply/preferences` | Mode + campaign prefs |
| POST | `/api/v1/autonomous-apply/pause` | Pause all |
| POST | `/api/v1/autonomous-apply/cancel-pending` | Cancel non-submitted |
| GET | `/api/v1/autonomous-apply/queue` | Live queue |
| POST | `/api/v1/applications/{id}/retry` | Retry failed_retryable |
| GET | `/api/v1/autonomous-apply/capabilities` | Adapter matrix for UI |

Swipe handler gains optional enqueue hook when mode+consent allow.

## Controlled E2E proof path

1. **HireAsian in-platform adapter** against employer-owned test job (Compose) — primary acceptance.  
2. **Mock Greenhouse/Lever** fixtures for schema/submit/429/timeout — no live mass submit.
