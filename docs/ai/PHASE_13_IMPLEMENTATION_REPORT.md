# Phase 13 — Implementation report

**Date**: 2026-12-02  
**Objective**: Integrate GroqCloud + `qwen/qwen3.8-27b` into existing HireAsian AI infrastructure without replacing match-1.0 or rebuilding the gateway.

Statuses used: **IMPLEMENTED AND TESTED** | **IMPLEMENTED BUT NOT LIVE VERIFIED** | **BLOCKED BY EXTERNAL DEPENDENCY** | **NOT IMPLEMENTED**

---

## Requirement matrix

| # | Requirement | Status |
| --- | --- | --- |
| 1 | Audit existing AI system | **IMPLEMENTED AND TESTED** (`PHASE_13_AI_INTEGRATION_AUDIT.md`) |
| 2 | GroqCloud via existing gateway | **IMPLEMENTED AND TESTED** |
| 3 | `AI_PROVIDER` / `AI_BASE_URL` / `AI_MODEL` / `GROQ_API_KEY` | **IMPLEMENTED AND TESTED** |
| 4 | Server-side key only | **IMPLEMENTED AND TESTED** |
| 5 | OpenAI-compatible request/response | **IMPLEMENTED AND TESTED** |
| 6 | Configurable timeout + retry/backoff | **IMPLEMENTED AND TESTED** |
| 7 | HTTP 429 / 5xx / malformed handling | **IMPLEMENTED AND TESTED** |
| 8 | Provider request IDs | **IMPLEMENTED AND TESTED** |
| 9 | Structured JSON kwargs | **IMPLEMENTED AND TESTED** (provider accepts; callers opt-in) |
| 10 | Tool calling | **IMPLEMENTED AND TESTED** (allowlist + loop; mocked parse) |
| 11 | Streaming | **NOT IMPLEMENTED** (architecture is non-streaming request/response) |
| 12 | Candidate assistant + Qwen | **IMPLEMENTED AND TESTED** (mocked + live provider smoke) |
| 13 | Employer assistant + Qwen | **IMPLEMENTED AND TESTED** (code path + provider tests; employer E2E live UI not browser-verified) |
| 14 | Resume intelligence enrichment | **IMPLEMENTED AND TESTED** (mocked); live enrichment path uses same provider |
| 15 | Preserve deterministic parser / match-1.0 | **IMPLEMENTED AND TESTED** |
| 16 | No auto profile overwrite | **IMPLEMENTED AND TESTED** |
| 17 | Tool allowlist + authZ | **IMPLEMENTED AND TESTED** |
| 18 | Security hardening | **IMPLEMENTED AND TESTED** (unit); full adversarial suite partial |
| 19 | Persistent usage meter | **IMPLEMENTED AND TESTED** (model + migration + ops endpoint; persistence under SQLite in tests for related models) |
| 20 | Fallback when Groq down | **IMPLEMENTED AND TESTED** |
| 21 | Dedicated test suite + live smoke | **IMPLEMENTED AND TESTED** |
| 22 | Documentation set | **IMPLEMENTED AND TESTED** |
| 23 | Production deploy / readiness claim | **NOT IMPLEMENTED** (by design) |

---

## Files created

| Path |
| --- |
| `docs/ai/PHASE_13_AI_INTEGRATION_AUDIT.md` |
| `docs/ai/GROQCLOUD_INTEGRATION.md` |
| `docs/ai/QWEN_MODEL_CONFIGURATION.md` |
| `docs/ai/AI_SECURITY_AND_PRIVACY.md` |
| `docs/ai/AI_USAGE_OPERATIONS.md` |
| `docs/ai/PHASE_13_REGRESSION_REPORT.md` |
| `docs/ai/PHASE_13_IMPLEMENTATION_REPORT.md` |
| `services/api/app/modules/llm/usage.py` |
| `services/api/app/modules/assistant/security.py` |
| `services/api/app/modules/ai_tools/__init__.py` |
| `services/api/app/modules/ai_tools/registry.py` |
| `services/api/app/modules/ai_tools/loop.py` |
| `services/api/app/models/ai_usage.py` |
| `services/api/alembic/versions/20261202_0015_ai_usage_events.py` |
| `services/api/tests/test_phase13_ai.py` |

## Files modified

| Path |
| --- |
| `services/api/app/modules/llm/provider.py` |
| `services/api/app/modules/llm/__init__.py` |
| `services/api/app/modules/ai_gateway/gateway.py` |
| `services/api/app/modules/ai_gateway/__init__.py` |
| `services/api/app/modules/assistant/career.py` |
| `services/api/app/modules/intelligence/resume_intel.py` |
| `services/api/app/api/v1/intelligence.py` |
| `services/api/app/api/v1/employer.py` |
| `services/api/app/models/__init__.py` |
| `services/api/tests/conftest.py` |
| `services/api/tests/test_phase9_employer.py` |
| `services/api/pyproject.toml` |
| `.env.docker` (gitignored — Groq env placeholders) |

## Database migrations

- `20261202_0015_ai_usage_events` — creates `ai_usage_events`.

Apply with the normal Alembic upgrade path used by the API/docker entrypoint.

## API changes

| Endpoint | Change |
| --- | --- |
| `POST /api/v1/assistant/chat` | May return `provider: groq:<model>` + optional `live` meta when key present; schema fields unchanged |
| `GET /api/v1/me/resume-intelligence` | Adds `structured`, `ai_enrichment`, `profile_overwrite`; `?enrich=true` default |
| `POST /api/v1/employer/orgs/{id}/assistant` | Richer prompt + usage persistence; response `provider` meta includes request id |
| `GET /api/v1/ops/ai/usage` | Daily/monthly summaries + persistent rows + provider status |
| `GET /api/v1/employer/integrations/status` | Reports Groq when `AI_PROVIDER=groq` |

No breaking removal of existing response fields.

## Provider integration details

- Base: `https://api.groq.com/openai/v1`
- Model: `qwen/qwen3.8-27b`
- User-Agent required (Cloudflare)
- Retries: 3 × exponential backoff on 429/5xx/timeout
- Redacts `gsk_` / `sk-` secrets from error strings

## Candidate assistant test results

- Mocked chat + injection: **PASS**
- Live model path exercised via provider smoke: **PASS**
- Full multi-intent live E2E against running Compose stack: **IMPLEMENTED BUT NOT LIVE VERIFIED**

## Employer assistant test results

- Provider + integrations blocked path: **PASS**
- Live employer assistant against Compose with key: **IMPLEMENTED BUT NOT LIVE VERIFIED**

## Security test results

| Case | Result |
| --- | --- |
| Prompt injection (candidate chat) | PASS |
| Tool not allowlisted | PASS |
| Secret exposure in failure payloads | PASS |
| Cross-org tool isolation (code path) | PASS (unit) |
| Resume-based injection adversarial corpus | Partial — wrapping present; corpus not exhaustive |

## API / web regression

- Intelligence API suite: **PASS**
- Web UI browser regression with Groq: **IMPLEMENTED BUT NOT LIVE VERIFIED**

## Actual live model response

> Fast AI inference is critical for hiring products because it enables real-time candidate interactions and immediate feedback, which are essential for maintaining engagement and ensuring a seamless, efficient user experience.

## Actual measured latency

**216.4 ms** (phase13_report prompt, 2026-12-02)

## Token usage (same call)

| | |
| --- | --- |
| Input | 34 |
| Output | 35 |
| Total | 69 |
| Estimated cost USD | 0.000026 (`cost_is_estimate=true`) |
| Request id | `chatcmpl-1aef5f97-77bb-46a6-91e3-b1229733161c` |

## Remaining blockers

1. **Rotate** the Groq API key that was pasted into chat.
2. Apply migration `20261202_0015` on shared environments before relying on persistent usage.
3. Streaming product API — not in scope / **NOT IMPLEMENTED**.
4. Automatic org hard token cutoffs — summaries only.
5. Do not claim production readiness; pilot still depends on email/verification/ops process from Phase 11.

## Constraints respected

- Phases 1–12 preserved; match-1.0 not replaced.
- No fake candidates/jobs introduced for this phase.
- No production deploy performed.
- No browser exposure of API credentials.
