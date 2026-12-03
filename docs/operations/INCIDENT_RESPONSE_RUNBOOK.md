# Incident response runbook (staging / Compose)

## Severity

| Level | Example | First action |
| --- | --- | --- |
| SEV-1 | Data leak, auth bypass | Contain (revoke keys, take API offline if needed), preserve logs |
| SEV-2 | API down, DB unreachable | Restore service, communicate status |
| SEV-3 | Degraded search / email blocked | Mitigate; document external blocker |

## Checklist

1. Confirm blast radius (API / worker / DB / web).
2. Capture `docker compose ps`, recent API logs (redact secrets).
3. Do **not** paste JWT, Groq, Resend, or DB passwords into chat.
4. Prefer rollback of `api` image over schema surgery.
5. After recovery: note root cause, follow-up ticket, whether production was affected (usually N/A on Compose).

## Auth compromise

1. Rotate `HIREASIAN_JWT_SECRET` and force re-login.
2. Rotate ops token and any provider keys that may have leaked.
3. Never reuse a previously exposed Groq key.
