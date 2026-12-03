# AI Usage Operations

## Gateway

`app/modules/ai_gateway/gateway.py` — single entry for metered AI tasks.

Tasks (token estimates until a live provider is wired):

| Task | Est. tokens in/out |
| --- | --- |
| cv_parse | 6000 / 1500 |
| tailor_application | 4000 / 1500 |
| career_assistant | 2500 / 800 |
| resume_gap | 1500 / 400 |
| job_normalise / outreach_draft | reserved |

Cost estimate in meter: blended **$1 / MTok** (placeholder).

## Observability

```http
GET /api/v1/ops/ai/usage?limit=50
```

Returns recent meter rows + `window_cost_usd_estimate`.  
In-memory only in MVP — restart clears the buffer. Ship to ClickHouse/OLAP later.

## Limits

| Control | Value |
| --- | --- |
| Assistant messages / candidate / UTC day | 40 |
| Application prepare daily caps | plan-based (`PLAN_CAPS`) |
| Resume upload size | 5 MB |

## Failure modes

- Schema validation failure → one retry, then error
- Provider missing → deterministic handler (no hard outage for career/tailor/cv)
- 429 on assistant when daily limit hit

## Privacy

- Meter stores `candidate_id` / `job_id` only — not resume text
- Chat history is candidate-owned; purge follows account deletion path (extend purge job to cascade `ai_*` tables — FK CASCADE on candidate delete)
