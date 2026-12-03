# Environment configuration guide

Primary file for Compose: `.env.docker` (gitignored secrets). **Never commit real keys. Never paste keys into chat.**

## Core

| Variable | Required | Notes |
| --- | --- | --- |
| `DATABASE_URL` | Yes (Compose sets) | Postgres DSN |
| `REDIS_URL` | Yes | Redis |
| `HIREASIAN_JWT_SECRET` | Yes for non-dev | JWT signing |
| `HIREASIAN_OPS_TOKEN` | Yes for ops | Org verify / reindex |
| `CORS_ORIGINS` | Yes | Include web + Expo origins |
| `TYPESENSE_*` | Optional | Search; API falls back when disabled |

## Email

| Variable | Status when empty |
| --- | --- |
| `RESEND_API_KEY` | Delivery **blocked** (honest) |
| `RESEND_FROM` | Optional from-address |

## AI (deferred by founder)

| Variable | Notes |
| --- | --- |
| `AI_PROVIDER` | `groq` |
| `AI_BASE_URL` | `https://api.groq.com/openai/v1` |
| `AI_MODEL` | `qwen/qwen3.8-27b` |
| `GROQ_API_KEY` | Empty → offline assistants; **do not request** |

## Payments

Stripe / RevenueCat variables are **not** wired for live charges. Candidate plan activation via QA entitlements must not be treated as paid.

## Presence check (safe)

```bash
python3 - <<'PY'
from pathlib import Path
p=Path('.env.docker')
for line in p.read_text().splitlines():
    if line.startswith('GROQ_API_KEY=') or line.startswith('RESEND_API_KEY='):
        k,v=line.split('=',1)
        print(k, 'SET' if v.strip() else 'EMPTY')
PY
```
