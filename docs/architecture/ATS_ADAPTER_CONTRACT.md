# ATS Adapter Contract (Phase 21)

## Interface

Every adapter implements:

```text
supports(job) -> Capability
get_application_schema(job) -> Schema | NeedsHuman | Unsupported
prepare_submission(application, snapshot, answers) -> Payload
validate_submission(payload, schema) -> ValidationResult
submit(application, payload) -> SubmitResult
retrieve_submission_status(reference) -> StatusResult
handle_rate_limit(response) -> RetryAdvice
classify_error(response | exception) -> ErrorClass
```

### Capability

```json
{
  "provider": "greenhouse",
  "discovery": true,
  "schema": true,
  "submission": false,
  "confirmation": false,
  "auth": "per_board_job_board_api_key",
  "browser_required": false,
  "rate_limit": "provider_429",
  "notes": "Submission blocked until employer key stored"
}
```

### SubmitResult (honest)

```json
{
  "ok": true,
  "evidence": {
    "provider": "hireasian",
    "provider_job_id": "...",
    "provider_application_id": "...",
    "raw_status": 201,
    "received_at": "ISO-8601"
  },
  "confirmation": "accepted" | "pending" | "unknown"
}
```

`ok=true` with `confirmation=pending|unknown` → application status `submitted_unconfirmed`, **not** `applied`.

### ErrorClass

`retryable` | `permanent` | `duplicate` | `needs_human` | `blocked_by_provider` | `auth_missing` | `rate_limited` | `ambiguous_timeout`

**Ambiguous timeout rule:** call `retrieve_submission_status` (or equivalent idempotent lookup) before any retry submit.

---

## Adapter registry

| Adapter id | Submission support (Phase 21 target) | Auth |
| --- | --- | --- |
| `hireasian_inplatform` | **Yes** (controlled E2E) | Candidate session; employer-owned job |
| `greenhouse` | Schema + mock submit; live **EXTERNALLY BLOCKED** without board API key | HTTP Basic: Job Board API key / empty password |
| `lever` | Schema + mock submit; live blocked without account API key | Lever API key (admin-issued) |
| `ashby` | Research + stub | Ashby API credentials |
| `smartrecruiters` | Research + stub | SmartToken / OAuth |
| `browser_permitted` | Stub with CAPTCHA-stop | N/A — site policy dependent |
| `assisted_fallback` | Always — opens human path | None |

Registration is explicit in code. UI capability endpoint must not mark `submission=true` until a controlled proof exists for that adapter.

---

## Provider notes (official)

### Greenhouse Job Board API

- Read jobs: public board token (already used for ingest).
- Submit: `POST https://boards-api.greenhouse.io/v1/boards/{board_token}/jobs/{id}`
- Auth: Job Board API key via Basic Auth (key as username). **Per employer board**, not universal.
- Questions from job payload `questions` array; client-side required-field validation (Greenhouse may not reject missing required fields).
- Prefer multipart when uploading resume/cover letter.
- HireAsian stores `board_identifier` + `external_id` today; **does not** store board API keys yet.

### Lever

- Public postings used for ingest (`v0`).
- Apply / questions require authorized API key; handle **429** with backoff.
- Do not mass-test against production Lever accounts.

### Ashby

- Form schema via job posting info; submit via `applicationForm.submit`; files via upload handles.
- Requires org API access — not available for arbitrary public boards HireAsian merely indexes.

### SmartRecruiters

- `GET /postings/:uuid/configuration` for questions.
- `POST /postings/:uuid/candidates` with token; status retrieve endpoint exists.
- Consent decisions required for GDPR fields.

### HireAsian in-platform

- Maps to existing `POST /api/v1/employer/apply/{job_id}` semantics internally (service call, not HTTP loopback in production path).
- Creates `AtsApplication`; optionally links `application_id`.
- Confirmation: provider reference = ATS row id → can mark `applied` with evidence when create succeeds inside our DB transaction.

---

## Credential storage (when activated)

- Server-side only; never mobile.
- Scoped to `company_board_id` or org integration row.
- Encrypted at rest (platform secret); audit access.
- Missing credential → `auth_missing` → UI: “This employer has not authorized HireAsian submission.”

---

## Capability matrix (initial honesty)

| Provider | Discovery | Schema | Submission | Confirmation | Auth | Restrictions |
| --- | --- | --- | --- | --- | --- | --- |
| HireAsian employer | Y | Y | Y (in-app) | Y (DB evidence) | Session | Employer-owned jobs only |
| Greenhouse | Y | Y (job questions) | Blocked w/o key | Partial | Per-board key | No universal key; no CAPTCHA bypass |
| Lever | Y | Y (apply questions API) | Blocked w/o key | Partial | Account key | 429 sensitive |
| Ashby | Y | Y (documented) | Stub | Stub | Org API | Not public-board submit |
| SmartRecruiters | Y | Y (documented) | Stub | Y (status API) | Token/OAuth | Partner auth |
| Browser | Partial | Partial | Stop on walls | Receipt capture only | N/A | Not universal |
| Assisted | Y | N/A | Human | Confirm/webhook | N/A | Default fallback |
