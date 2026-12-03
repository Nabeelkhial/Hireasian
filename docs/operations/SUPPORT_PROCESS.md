# Support process (internal beta)

**Scope:** Closed internal beta operators — not public SLA.

## Channels

| Channel | Use for |
| --- | --- |
| Ops token + `/ops` web | Account deletion review, org deletion requests |
| In-app notifications | Product events already persisted |
| Operator email (configure ESP) | Password reset / verify once Resend is live |

## Severity

| Sev | Example | Response target (beta) |
| --- | --- | --- |
| S1 | Data loss, auth outage, false Applied | Same day; freeze deploy |
| S2 | Matching wrong for many users, apply stuck | 1 business day |
| S3 | UX polish, copy | Backlog |

## Playbooks

1. **False Applied** — Confirm webhook secret rotation (`SECRET_ROTATION.md`); check application status + `confirmed` flag; never mark Applied without email proof or user confirm.
2. **Account lockout** — Password reset API exists; delivery blocked without ESP — operator can issue reset token via secure ops path only when documented.
3. **Billing confusion** — Lab entitlements ≠ paid; release builds must show “Continue browsing” when store billing is off.

## Evidence to collect

- Request time (UTC), user id / email hash, app version, API `X-Request-Id` if present, screenshots.

## Escalation

Product owner for policy; engineering for defects; legal for privacy requests once counsel policy is published.
