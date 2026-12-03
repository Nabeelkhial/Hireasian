# AI usage operations

## What is recorded

| Field | Source |
| --- | --- |
| user / candidate / organization ids | Auth context |
| provider / model | Live response + config |
| request_type / task | Caller |
| tokens in/out/total | Provider `usage` |
| duration_ms | Client-side timer |
| success / status | `ok` / `blocked` / `failed` |
| provider_request_id | Response `id` / headers |
| estimated_cost_usd | Configured $/MTok estimate |

**Not recorded** in ordinary usage rows: API keys, full prompts, full model completions.

## Storage

1. In-memory meter — `modules/ai_gateway.gateway._METER` (process local).
2. Persistent — table `ai_usage_events` (Alembic `20261202_0015`).

## Ops API

```http
GET /api/v1/ops/ai/usage?limit=50
X-Ops-Token: <token>
```

Includes `daily_summary`, `monthly_summary`, `persistent_rows`, `provider` status.

## Limits

| Scope | Limit |
| --- | --- |
| Candidate assistant | 40 user messages / UTC day |
| Employer assistant | 30 req/min per user; 60/min per IP |
| Prompt size | 12_000 chars soft refuse |

Organization-level hard token caps are recorded as a follow-up hardening item; daily/monthly summaries exist for operators to enforce manually.

## Cost honesty

`estimated_cost_usd` / `cost_usd` are **not billed amounts**. Groq free-tier quotas are **not** assumed unlimited. Update `AI_COST_*_PER_MTOK` when pricing is known.
