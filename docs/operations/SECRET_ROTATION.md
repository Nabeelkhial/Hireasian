# Secret rotation (lab → staging → prod)

**Audience:** operators. Do not put secret values in git or tickets.

## Inventory

| Secret | Used by | Rotate when |
| --- | --- | --- |
| `JWT_SECRET` | Candidate/employer access tokens | Suspected leak; quarterly |
| `HIREASIAN_OPS_TOKEN` | Ops admin routes | Staff change; quarterly |
| `HIREASIAN_WEBHOOK_SECRET` / `APPLICATION_CONFIRM_WEBHOOK_SECRET` | Email → Applied confirm webhook | ESP reconnect; leak |
| `HIREASIAN_STORE_WEBHOOK_SECRET` | Store billing webhook (gated) | Store account change |
| `RESEND_API_KEY` | Outbound email | Provider rotate |
| `GROQ_API_KEY` / AI keys | Optional LLM | Provider rotate |

## Procedure

1. Generate a new high-entropy value offline (password manager / `openssl rand -hex 32`).
2. Set the new value in the secret store / staging env **before** cutting over clients.
3. For JWT: expect existing access tokens to invalidate; refresh sessions may still work until refresh secret/session strategy changes — plan a brief login bump.
4. For webhooks: update ESP/header config in the same change window; dual-accept old+new for ≤24h if your ESP supports only one secret (HireAsian accepts either `HIREASIAN_WEBHOOK_SECRET` or `APPLICATION_CONFIRM_WEBHOOK_SECRET`).
5. Remove the old value; run `scripts/config_lint.py` with `HIREASIAN_ENV=production` against the new env.
6. Record rotation time in the ops log (who/what/when — never the secret).

## Production guards

- `config_lint.py` rejects known-default secrets, wildcard CORS, and disabled rate limits.
- Email confirm webhook returns **503** in production if only known-default secrets are configured.
- Store billing webhooks stay **blocked** unless `HIREASIAN_ALLOW_STORE_BILLING_WEBHOOK=1`.
