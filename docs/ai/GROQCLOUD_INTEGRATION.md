# GroqCloud integration

HireAsian uses GroqCloud as the primary OpenAI-compatible inference provider.

| Setting | Value |
| --- | --- |
| Provider | GroqCloud (`AI_PROVIDER=groq`) |
| API base | `https://api.groq.com/openai/v1` |
| Default model | `qwen/qwen3.8-27b` |
| Protocol | OpenAI Chat Completions |
| Key location | Server-side only (`GROQ_API_KEY`) |

## Architecture

```
Routes → assistant / resume / employer handlers
       → modules/llm/provider.try_complete_llm
       → https://api.groq.com/openai/v1/chat/completions
       → modules/llm/usage (meter + ai_usage_events)
       → modules/ai_gateway.complete (schema validation)
```

Offline deterministic handlers remain the fallback when the key is missing, the provider fails, or rate limits persist after retries.

## Environment variables

| Variable | Required | Description |
| --- | --- | --- |
| `AI_PROVIDER` | Recommended | `groq` |
| `GROQ_API_KEY` | Yes for live | Server secret — never ship to browsers/mobile |
| `AI_BASE_URL` | Optional | Default Groq OpenAI-compatible base |
| `AI_MODEL` | Optional | Default `qwen/qwen3.8-27b` |
| `AI_TIMEOUT_SECONDS` | Optional | Default `30` |
| `AI_COST_INPUT_PER_MTOK` / `AI_COST_OUTPUT_PER_MTOK` | Optional | Estimate only |

Legacy aliases still work: `OPENAI_API_KEY`, `AI_PROVIDER_API_KEY`, `AI_PROVIDER_BASE_URL`, `AI_PROVIDER_MODEL`.

## Local development

1. Put `GROQ_API_KEY` in `.env.docker` (gitignored) — never commit the key.
2. Set `AI_PROVIDER=groq`, `AI_MODEL=qwen/qwen3.8-27b`.
3. Restart API: `docker compose --env-file .env.docker up -d api`.
4. Check `GET /api/v1/employer/integrations/status` → `llm.status=ready`.

**Cloudflare note**: requests must send a `User-Agent`. The provider module sets `HireAsian/0.1 (ai-gateway)`.

## Behaviour

| Outcome | Client experience |
| --- | --- |
| `ok` | Live model text; provider/model/request id recorded |
| `blocked` | No network call; offline handlers still answer |
| `failed` | Controlled fallback; failure metered; no invented LLM text |

Retries: up to 3 attempts with exponential backoff on HTTP 429/5xx and timeouts.

## Security

- Keys never returned in API JSON or ordinary logs (redaction applied).
- No second paid provider auto-failover.
- Model identity always recorded (`provider` + `model`); no silent switches.

## Free-tier / cost

Do not assume Groq free-tier quotas are unlimited. `cost_usd` / `estimated_cost_usd` are **estimates**, not invoices.

## Ops

```http
GET /api/v1/ops/ai/usage
X-Ops-Token: <HIREASIAN_OPS_TOKEN>
```

Returns in-memory meter rows, persistent `ai_usage_events` summaries (daily/monthly), and provider status.
