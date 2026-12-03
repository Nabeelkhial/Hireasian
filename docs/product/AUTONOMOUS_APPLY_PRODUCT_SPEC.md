# Autonomous Apply — Product Spec (Phase 21)

**Status:** Design  
**Depends on:** `docs/architecture/AUTONOMOUS_APPLY_EXISTING_SYSTEM_AUDIT.md`

## Promise

A candidate who has **explicitly** enabled autonomous apply can swipe on an eligible job and HireAsian will prepare and, when a **supported authorized channel** exists, submit on their behalf.

This is **not** a promise that every job can be auto-submitted.

## Modes

| `application_mode` | Behavior |
| --- | --- |
| `assisted` (default) | Today’s path: prepare → approve → WebView → human submit → confirm |
| `autonomous` | Swipe intent → policy check → prepare → adapter submit when eligible; otherwise explain and fall back |

Mode is a candidate preference. Changing mode does not rewrite historical applications.

## Single-swipe intent

When `application_mode=autonomous` and consent is active:

1. Candidate swipes `interested` or `priority` on a job.
2. System evaluates eligibility (consent, freshness, duplicate, profile, resume, prefs, quota, adapter support).
3. If eligible → create/enqueue application; show “Queued / Preparing / …”.
4. If ineligible → show **why** (never silent discard). Offer assisted path when useful.

`pass` never queues an application. Undo swipe cancels **queued/preparing** intents that have not submitted; does not retract already-submitted applications.

## Consent (required)

Autonomous submit requires a server-side consent record (see security model). Swipe alone is never consent. Revocation immediately stops new enqueues and cancels non-submitted work.

## Human review gates

Always require candidate review before submit when:

- Unverified or conflicting profile facts
- Legal declarations
- Sensitive personal questions
- Unknown sponsorship / work authorization
- Subjective personal statements without a candidate-approved answer
- Adapter returns `requires_human` / CAPTCHA / unexpected auth

## Honesty

| State shown | Meaning |
| --- | --- |
| Prepared | Package ready; not sent |
| Submitting | Attempt in flight |
| Submitted (unconfirmed) | Request accepted by adapter; awaiting evidence |
| Applied | Evidence persisted (provider reference and/or confirm) |
| Needs action | Candidate must answer / approve |
| Blocked by provider | CAPTCHA, auth wall, unsupported |
| Failed | Retryable or permanent — copy says which |

Never mark Applied because a browser clicked Submit or an HTTP client flushed bytes without a provider response.

## Batch campaigns

Optional later surface: authorized campaigns with role/location/salary/limits/exclusions. Each job remains an individually auditable application. No duplicates. No applications outside preferences.

## Non-goals (Phase 21)

- CAPTCHA solve / bot evasion
- Universal Greenhouse/Lever submit without employer keys
- Mass live employer testing
- Production launch / final audit
- Live Groq calls unless separately authorized
