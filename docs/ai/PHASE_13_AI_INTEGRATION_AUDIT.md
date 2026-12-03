# Phase 13 — AI integration audit

**Date**: 2026-12-02  
**Scope**: GroqCloud + `qwen/qwen3.8-27b` via existing HireAsian AI gateway  
**Constraint**: Do not rebuild existing AI infrastructure; preserve match-1.0 and API contracts.

---

## Existing architecture

```
Client (web/mobile)
  → FastAPI routes
      → Candidate: POST /api/v1/assistant/chat  (intelligence.py)
      → Employer:  POST /api/v1/employer/orgs/{id}/assistant  (employer.py)
      → Resume:    GET  /api/v1/me/resume-intelligence
      → Ops:       GET  /api/v1/ops/ai/usage
  → Domain modules
      → modules/assistant/career.py     deterministic career replies + gateway.complete
      → employer recruiter_assistant    try_complete_llm → offline handlers → gateway.complete
      → modules/intelligence/resume_intel.py   heuristic gaps only
      → workflows/cv_parse.py           deterministic parser + gateway metering
  → Provider
      → modules/llm/provider.py         OpenAI-compatible HTTP (OPENAI_API_KEY / AI_PROVIDER_*)
  → Meter
      → modules/ai_gateway/gateway.py   in-memory _METER + Pydantic schema validation
```

| Layer | File | Role |
| --- | --- | --- |
| OpenAI-compatible HTTP | `services/api/app/modules/llm/provider.py` | `try_complete_llm`, `llm_provider_status` |
| Schema + meter | `services/api/app/modules/ai_gateway/gateway.py` | `complete()`, `last_meter_rows()` |
| Candidate assistant | `modules/assistant/career.py` | Deterministic intents; gateway meters offline |
| Employer assistant | `api/v1/employer.py` | Live LLM attempt + offline task handlers |
| Resume intelligence | `modules/intelligence/resume_intel.py` | Heuristic gaps; no LLM |
| CV parse | `workflows/cv_parse.py` | Deterministic `parse_resume_text` |
| Rate limits | `modules/rate_limit.py` + route checks | Employer AI 30/min; candidate daily 40 |
| Prompt injection | `career.py` `_INJECTION` regex | Basic; resume/JD content not fully treated as untrusted |
| Chat persistence | `models/ai_chat.py` | Conversations/messages for candidates |
| Docs | `docs/LIVE_AI_INTEGRATION.md` | Employer-focused live AI notes |

---

## Reusable components (do not rebuild)

1. **`try_complete_llm`** — extend for Groq env vars, User-Agent, request IDs, tools/JSON.
2. **`gateway.complete`** — keep schema validation + metering; pass `meter_override` from live calls.
3. **Career deterministic handlers** — retain as fallback and as factual evidence for LLM prompts.
4. **Employer offline task handlers** — `jd_draft`, `shortlist`, `fit`, `interview_questions`, `compare`, `resume_summary`.
5. **match-1.0** — `match_job_to_candidate` / recommendations remain source of fit scores.
6. **Ops usage endpoint** — extend; do not replace auth (`X-Ops-Token`).
7. **Integrations status** — `GET /employer/integrations/status` already exposes `llm_provider_status()`.

---

## Missing functionality (Phase 13 gaps)

| Gap | Notes |
| --- | --- |
| Groq-specific config | No `AI_PROVIDER=groq`, `GROQ_API_KEY`, `AI_BASE_URL`, `AI_MODEL` |
| Cloudflare User-Agent | Groq rejects bare `urllib` without `User-Agent` (HTTP 403 / CF 1010) |
| Candidate live LLM path | Career assistant never calls `try_complete_llm` |
| Resume LLM enrichment | Heuristic only; no Qwen interpretation layer |
| Tool calling allowlist | No backend tools exposed to the model |
| Persistent usage | Meter is process-local `_METER` only |
| Provider request IDs | Not recorded |
| Structured JSON / tools kwargs | Not in provider API |
| Document-as-untrusted | Resume/JD injection hardening incomplete |
| Usage limits by org | Candidate daily limit only; no org token budgets |
| Streaming API | Gateway is request/response only |
| Cost accuracy | Rough OpenAI mini formula; Groq pricing unknown → estimates only |

---

## Potential breaking changes (avoid)

- Changing assistant response shapes (`AssistantReply`, `RecruiterAssistOut`).
- Replacing match scores or algorithm version.
- Auto-writing profile/resume facts from LLM output.
- Exposing API keys to clients.
- Silent model fallback without recording provider/model.
- Autonomous ATS stage changes.

**Safe approach**: extend provider resolution; enrich answers when live; always fall back to existing offline handlers; keep schemas stable; add optional fields (`provider`, request id) without removing existing ones.

---

## Live probe (pre-implementation)

| Check | Result |
| --- | --- |
| `GET /models` with User-Agent | Lists `qwen/qwen3.8-27b` among others |
| Chat without User-Agent | Cloudflare **403 / 1010** |
| Chat `qwen/qwen3.8-27b` + User-Agent | **OK** (~265 ms, tokens recorded) |
| Pasted key in chat | **Must rotate** — treat as compromised for any shared log |

---

## Integration plan

1. **Audit** (this doc) — done.
2. **Provider** — Groq defaults, `GROQ_API_KEY`, timeouts, exponential backoff, 429/5xx, request id, JSON/tools kwargs, never log secrets.
3. **Candidate assistant** — after deterministic facts, call Qwen with strict system policy; keep facts from platform data.
4. **Employer assistant** — richer authorized context in prompt; keep advisory offline fallback.
5. **Resume intelligence** — LLM suggestions marked `uncertain` / `review_required`; never overwrite profile.
6. **Tools** — explicit allowlist + auth context; max tool-loop iterations; no SQL/URL fetch.
7. **Security** — expand injection guards for resume/JD; tool auth tests.
8. **Usage** — persistent `ai_usage_events` + gateway meter; daily/monthly summaries for ops.
9. **Fallback** — blocked/failed → offline handlers; matching stays up.
10. **Tests** — mocked provider suite + optional live smoke (key from env only).
11. **Docs / report** — Groq, Qwen, security, ops, regression, implementation statuses.

---

## Classification before implementation

| Item | Status |
| --- | --- |
| OpenAI-compatible gateway + employer live path | Exists |
| Candidate live LLM | Missing |
| Groq / Qwen config | Missing |
| Persistent usage + tools + resume AI | Missing |
| match-1.0 | Preserve |
| Production readiness claim | Out of scope |
