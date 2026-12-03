# Milestone 7 — Communications (lab pass)

**Date:** 2026-12-02

## Shipped

| Item | Evidence |
| --- | --- |
| Email service blocked-state tests | `tests/test_email_service.py` |
| Push token stub | `POST /api/v1/notifications/push-token`, `tests/test_push_token.py` |
| Confirmation nudge ≠ email | `tests/test_confirmation_nudge.py::test_confirmation_nudge_never_calls_email` |

## Deferred

- Resend live send (M0-R060)
- Expo push delivery (M0-R061)