# Autonomous Apply — Security Model (Phase 21)

## Principles

1. **Explicit authorization** — swipe ≠ consent.  
2. **Least privilege** — channel, category, location, and limit scopes.  
3. **Revocable** — revoke stops new work; cancels non-submitted.  
4. **Auditable** — every grant, change, revoke, and attempt is logged.  
5. **No fabrication** — answers must cite provenance.  
6. **No abuse of third parties** — no CAPTCHA bypass, no auth bypass, no unauthorized API submit.  
7. **No fake Applied** — evidence required.

## Consent record (required fields)

| Field | Purpose |
| --- | --- |
| `candidate_id` | Subject |
| `consent_version` | Schema version of this grant |
| `terms_version` | Legal terms pointer |
| `granted_at` | Timestamp |
| `revoked_at` | Null until revoke |
| `channels[]` | e.g. `hireasian_inplatform`, `partner_api`, `browser_permitted` |
| `resume_and_profile_usage` | Boolean + purpose text hash |
| `permitted_job_categories[]` | Allowlist (empty = none; explicit `*` only if product allows all) |
| `permitted_locations[]` | Allowlist |
| `salary_preferences` | Structured min/currency/period |
| `work_authorization_instructions` | Explicit candidate text/enum — never inferred |
| `daily_limit` / `monthly_limit` | Caps (intersect with plan quota) |
| `answer_generation_authorized` | Boolean |
| `browser_automation_authorized` | Boolean |
| `audit_id` | Link to audit row |

**Revocation:** sets `revoked_at`, writes audit event, sets pause, cancels eligible pending applications.

## Human review triggers

Orchestrator **must not** auto-submit when:

- Fact confidence below threshold / unverified
- Conflicting profile fields
- Legal / EEO / disability / veteran / criminal questions (route to review)
- Work authorization / sponsorship unknown
- Free-text subjective questions without approved template answer
- Adapter classification `needs_human` or `blocked_by_provider`

## Credential handling

- ATS keys never leave server; never logged in full.
- Browser sessions: one attempt = one isolated context; destroy after attempt.
- Uploads: only candidate-owned resume artifacts from snapshot.

## Data minimization

- Analytics: no resume text, no full answers with PII dumps, no right-to-work raw strings in event props (existing handoff rule).
- Audit store may keep redacted provider payloads (truncate, strip files).

## Threat notes

| Threat | Mitigation |
| --- | --- |
| Silent mass apply | Consent + limits + provider concurrency + no real mass tests |
| Stale consent | Version + revoke + re-accept on terms bump |
| Cross-candidate session leak | Isolated browser contexts; no shared cookies |
| Duplicate submit after timeout | Verifier retrieve-before-retry |
| Webhook forgery | Existing shared secret; harden ownership checks when ESP wired |
| Prompt injection → fabricated CV | Confirmed-facts gate; refuse invent |

## Compliance posture (engineering)

- Candidate can export/delete via existing GDPR paths where present; autonomous consent included in export/delete scope when implemented.
- Do not auto-answer immigration/right-to-work.
- Employer ATS adapters only when contractual/technical authorization exists.
