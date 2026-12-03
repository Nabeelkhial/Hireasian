# Qwen model configuration

| Field | Value |
| --- | --- |
| Model id | `qwen/qwen3.8-27b` |
| Host | GroqCloud |
| Endpoint | `/openai/v1/chat/completions` |
| Config knobs | `AI_MODEL` (preferred), `AI_PROVIDER_MODEL` (legacy) |

## Changing the model

```bash
AI_PROVIDER=groq
AI_BASE_URL=https://api.groq.com/openai/v1
AI_MODEL=qwen/qwen3.8-27b
```

Restart the API process after changing env. The provider always records the **configured** and **returned** model ids on each call; it does not silently substitute another model.

## Capabilities used

| Capability | Support in HireAsian |
| --- | --- |
| Chat completions | Yes |
| Structured JSON (`response_format`) | Provider accepts kwargs; callers opt in |
| Tool calling | Yes via `modules/ai_tools` allowlist + bounded loop |
| Streaming | Provider HTTP path is non-streaming; product APIs remain request/response |

## Temperature / budgets

- Default temperature `0.2`
- Default `max_tokens` 800 (task overrides exist)
- Soft prompt budget: 12_000 characters

## Verification

Live smoke (2026-12-02): model `qwen/qwen3.8-27b` returned HTTP 200 with User-Agent set; measured ~216–265 ms for short prompts.
