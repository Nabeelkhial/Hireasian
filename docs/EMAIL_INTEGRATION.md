# Email integration (Resend)

Outbound email for employer flows is implemented in **`services/api/app/modules/email/service.py`**. Provider: **Resend** (`https://api.resend.com/emails`).

This document describes behavior when keys are present vs absent. It does **not** claim production deliverability without provider credentials and verification.

## Configuration

| Variable | Role |
| --- | --- |
| `RESEND_API_KEY` | Required for live send; empty → **blocked** |
| `RESEND_FROM` | Optional; default `HireAsian <noreply@hireasian.app>` |

**Local docker testing**: set `RESEND_API_KEY` in gitignored `.env.docker`. Until `hireasian.app` is verified in Resend, use `RESEND_FROM=HireAsian <beth.t@example.com>` (Resend onboarding sender). Rotate any key pasted into chat before production.

Templates live in `services/api/app/modules/email/templates.py` (HireAsian paper/jade/ink layout).

Status probe: `email_provider_status()` → `configured: true`, `status: ready` when the key is set.

Employer-facing honesty endpoint:

```http
GET /api/v1/employer/integrations/status
```

Returns `data.email` from `email_provider_status()` (requires employer JWT).

## Public API

### `send_email(...)`

| Concern | Behavior |
| --- | --- |
| No API key | Returns `status: blocked`, `provider_message_id: null` — **never simulated success** |
| Idempotency | `idempotency_key` or SHA256 hash of `to|subject|html`; replays successful `sent` responses with `idempotent_replay: true` |
| Retries | Up to 3 attempts on 429/5xx with backoff |
| HTTP errors (non-retry) | `status: failed`, `detail` with HTTP body snippet |
| Success | `status: sent`, `provider_message_id` from Resend JSON `id` |
| Headers | `Authorization: Bearer`, `Idempotency-Key` on outbound request |

Terminal states used in code: **`blocked` | `sent` | `failed`**.

### `send_invitation_email(...)`

Used from `POST /api/v1/employer/orgs/{org_id}/invites`:

- Builds HTML/text with org name, role, invite token (14-day expiry called out)
- Tags: `invitation`
- Idempotency key: `invite:{invite.id}`

Invite API response includes `email_delivery` object from send result. Notes in API:

> Do not claim delivery unless `email_delivery.status` is `sent`.

When blocked, invite still returns **`token`** for out-of-band sharing — not a claim of email delivery.

### Other helpers

| Function | Purpose |
| --- | --- |
| `send_security_email` | Tag `security` |
| `send_application_notification` | Tag `application` |

## Employer messaging channel

`POST /api/v1/employer/orgs/{org_id}/messages` with `channel: email` stores message but sets delivery **`queued`** — does not call Resend yet. **IMPLEMENTED BUT NOT LIVE-VERIFIED** for employer→candidate email channel.

## Ops / system email

No separate SendGrid/Postmark adapters in tree — Resend module is the single interface.

## Security and privacy

- Invite emails contain raw invite token — acceptable for MVP when rate-limited; rely on HTTPS and token entropy
- No logging of full API key
- Failed sends logged at WARNING with recipient + detail (no body dump)

## Testing

`services/api/tests/test_phase9_employer.py::test_invite_revoke_expire_reuse` asserts `email_delivery.status == blocked` without keys.

`test_integrations_status_blocked_without_keys` asserts integrations endpoint reports `email.status == blocked`.

## Classification

| Item | Status |
| --- | --- |
| Resend interface + idempotency + retry | **IMPLEMENTED AND TESTED** |
| Invitation wiring on invite create | **IMPLEMENTED AND TESTED** (blocked without key) |
| Live delivery with real key | **IMPLEMENTED** — verify with a controlled test send to an allowed inbox; rotate test keys |
| In-app message email channel | **NOT IMPLEMENTED** (queued only) |
| Simulated success without key | **NOT IMPLEMENTED** (fail-closed by design) |