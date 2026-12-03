# Live AI integration (employer assistant)

> **Phase 13**: GroqCloud + `qwen/qwen3.8-27b` is the primary provider. See `docs/ai/GROQCLOUD_INTEGRATION.md` and `docs/ai/PHASE_13_IMPLEMENTATION_REPORT.md`.

Recruiter-facing AI uses a **two-layer** design:

1. **`app/modules/llm/provider.py`** — OpenAI-compatible HTTP chat completions (`try_complete_llm`)
2. **`app/modules/ai_gateway/gateway.py`** — `complete()` schema validation + metering

Primary route: `POST /api/v1/employer/orgs/{org_id}/assistant` in `employer.py`.

Advisory only — humans make hiring decisions. No autonomous reject or stage changes.

## Configuration

| Variable | Role |
| --- | --- |
| `AI_PROVIDER` | `groq` (primary) or openai-compatible |
| `GROQ_API_KEY` | Groq server-side key |
| `AI_BASE_URL` / `AI_MODEL` | Default Groq base + `qwen/qwen3.8-27b` |
| `OPENAI_API_KEY` | Legacy / fallback key |
| `AI_PROVIDER_API_KEY` | Fallback alias |
| `AI_PROVIDER_MODEL` | Legacy model alias |
| `AI_PROVIDER_BASE_URL` | Legacy base alias |

**Local docker**: set `GROQ_API_KEY` in `.env.docker` (gitignored). Empty key → `llm_provider_status()` returns `status: blocked`.

Honesty endpoint:

```http
GET /api/v1/employer/integrations/status
```

Returns `data.llm` from `llm_provider_status()`.

## `try_complete_llm`

| State | When | Response |
| --- | --- | --- |
| `blocked` | No API key | No network call; `detail` explains missing key |
| `failed` | Prompt > 12_000 chars or HTTP errors after retries | No fabricated `text` |
| `ok` | Successful completion | `text`, token counts, rough `cost_usd`, `model`, `task` |

Retries: 3 attempts on 429/5xx with backoff (30s timeout).

**Never invents model output** when blocked or failed.

## Assistant handler flow

1. Rate limits: `employer_ai:{org_id}:{user.id}` 30/min; IP 60/min
2. Call `try_complete_llm` with recruiter system prompt (advisory, no autonomous rejection)
3. If `status == ok` and `text` present → use as `answer`, `provider_meta.mode = live`
4. If `blocked` → `provider_meta.mode = blocked`, fall through to **offline handlers**
5. If still no `answer`, deterministic handlers per `task`:

| Task | Offline behavior |
| --- | --- |
| `jd_draft` | Template JD sections |
| `shortlist` | Rank by stored `fit_snapshot` on ATS rows |
| `fit` | `match_job_to_candidate` narrative |
| `interview_questions` | Template questions from job skills |
| `compare` | Scores for up to 5 candidate ids |
| `resume_summary` | Facts from `build_candidate_intelligence` only |

Unsupported task → **422**.

6. `complete("recruiter_assistant", RecruiterAssistOut, ..., handler=handler, meter_override=...)`

### `meter_override`

Passed **only when** live provider succeeded:

```python
meter_override={
    "tokens_in": ...,
    "tokens_out": ...,
    "cost_usd": ...,
    "provider_mode": "live",
}
```

Gateway records real usage in in-memory `_METER` (same pattern as candidate AI). Offline runs use estimates with `provider_mode: offline_handler`.

Response includes `data.provider` echoing mode (`live`, `blocked`, `offline_handler`).

## Rate limits and audit

- Audit: `assistant.invoked` with task + provider meta
- Analytics: `ai_assistant` event on org

## Ops metering

Authenticated ops can read meter:

```http
GET /api/v1/ops/ai/usage
```

Requires `X-Ops-Token` / `HIREASIAN_OPS_TOKEN` (`require_ops_auth`).

## Without a key (current default)

| Behavior | Status |
| --- | --- |
| Integrations status `llm.status=blocked` | **IMPLEMENTED AND TESTED** |
| Assistant still returns structured answers via offline handlers | **IMPLEMENTED AND TESTED** |
| UI disclaimer on assistant page | **IMPLEMENTED BUT NOT LIVE-VERIFIED** |
| Live model quality / cost at scale | **BLOCKED** until key configured |

## Classification

| Item | Status |
| --- | --- |
| OpenAI-compatible provider module | **IMPLEMENTED AND TESTED** |
| Blocked path (no fake LLM text) | **IMPLEMENTED AND TESTED** |
| Gateway + meter_override on live path | **IMPLEMENTED AND TESTED** |
| Offline recruiter tasks | **IMPLEMENTED AND TESTED** |
| Live LLM in docker default env | **BLOCKED** (empty `OPENAI_API_KEY`) |
| Autonomous hiring actions | **NOT IMPLEMENTED** (by design) |