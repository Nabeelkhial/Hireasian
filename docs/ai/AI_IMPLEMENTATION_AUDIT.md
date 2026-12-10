# AI Implementation Audit (Phase 0)

Date: 2026-12-09. Source: the repository as it stands on `main` plus uncommitted local changes.
No cloud call was made for this audit. No AWS credentials exist on the audit machine.

## Summary

HireAsian already has most of the AI plumbing the brief asks for. The gaps are cost control,
not features: **nothing caps total AI spend in dollars**, and the per-candidate daily AI
limit is defined but **never enforced**. Fix those first (Phase 1), before any model is switched on.

## Architecture (verified)

| Layer | What exists | Where |
| --- | --- | --- |
| API | FastAPI, SQLAlchemy 2, Alembic, Postgres (SQLite in dev/tests) | `services/api` |
| Ingestion | Greenhouse, Lever, Ashby, SmartRecruiters and others; deterministic enrichment (geo, salary, skills, seniority) | `services/ingestion/hireasian_ingestion` |
| Search | Typesense (`TYPESENSE_ENABLED`), SQL ILIKE fallback | `app/modules/search` |
| Mobile | Expo SDK 58, expo-router | `apps/mobile` |
| Employer web | Next.js 15 | `apps/web` |
| Workers | Outbox poller, ingestion scheduler (`run_forever`), Temporal bridge (off by default) | `app/platform`, `app/modules/ingestion/scheduler.py` |
| Cache / limits | Redis when reachable, in-process fallback (`app/modules/rate_limit.py`) | `app/platform/redis_client.py` |
| Auth | Local JWT access tokens, refresh sessions, Supabase sign-in; owner-scoped queries (IDOR tests in `test_phase22`, `test_phase9`) | `app/auth.py`, `app/api/v1/auth.py` |
| CI | GitHub Actions: API pytest, Postgres migrations + `alembic check`, mobile vitest/tsc, web lint/build, dependency audit (hard gate) | `.github/workflows/ci.yml` |
| Secrets | Environment variables only; `config_lint` rejects dev secrets in production | `app/config.py` |

## Existing AI integrations

| Integration | What it is | Status |
| --- | --- | --- |
| `app/modules/llm/provider.py` `try_complete_llm` | The one shared LLM entry point. OpenAI-compatible chat completions (Groq by default, `AI_PROVIDER`, `AI_MODEL`). Input capped at 12k chars, 800 max output tokens, 30 s timeout, 3 attempts, keys redacted from errors, cost estimated from `AI_COST_*_PER_MTOK` and labeled `cost_is_estimate` | Works; no Bedrock path |
| `app/modules/llm/usage.py` + `AiUsageEvent` table | Usage row per call: user, candidate, org, provider, model, tokens, latency, success, estimated cost. Never stores prompts or responses | Works; recorded by every caller |
| `app/modules/llm/limits.py` | `AI_CANDIDATE_DAILY_LIMIT` (40) and org monthly request/token caps | **Candidate limit never called**; org caps enforced only on the employer route |
| `app/modules/ai_gateway/gateway.py` | In-memory meter, per-task token estimates, Pydantic structured-output validation | Works |
| `app/modules/ai_tools` | Tool-calling loop over read-only, owner-scoped tools for the career assistant | Works with OpenAI-format tools only |
| `app/api/v1/openui.py` | Generative-UI assistant: Thesys Gateway, or Amazon Bedrock `converse_stream` when `OPENUI_PROVIDER=bedrock` (default model `us.anthropic.claude-haiku-5-5`) | Separate path: own rate limit (30/hour), **no usage rows, no spend cap** |

Callers of `try_complete_llm`: career assistant, resume intelligence enrichment, employer
recruiter assistant, autonomous-apply free-text answers, AI tools loop. Every caller treats
`blocked`/`failed` as "use the deterministic result", so AI is already optional.

## Resume, job and matching (verified)

- **Resume:** upload (PDF/DOCX/TXT/MD, 5 MB cap, 30/hour) then `cv.parse` workflow;
  deterministic `resume_intelligence_v2` (chronology, evidence, normalize, quality, taxonomy,
  versions) produces facts with source evidence and quality signals. LLM enrichment is optional.
  Candidate-confirmed facts live in `profile.facts` with protected keys.
- **Job intelligence:** deterministic at ingestion: geography, workplace type, salary (ranges
  and single figures), seniority, employment type, skills (68-term lexicon + aliases, added
  2026-12-09). No LLM at ingestion.
- **Matching:** deterministic `app/modules/matching/engine.py`. Current weights: required skills
  0.28, preferred skills 0.10, experience 0.16, seniority 0.10, location 0.14, employment 0.06,
  salary 0.08, freshness 0.08. Explanations already list matched and missing skills and limitations
  ("Skill coverage unknown"). This matches the historical audit apart from preferred skills (0.10).
- **Application:** assisted apply (prepare, review, human submit, honest confirmation), screening
  answers bank, autonomous apply only for consented, eligible jobs with `AUTO_SUBMIT_LIVE` off.

## What to reuse, not rebuild

`try_complete_llm` as the provider interface; `AiUsageEvent` as the usage log; the gateway's
structured-output validation; `resume_intelligence_v2` provenance; the deterministic matcher as
the only source of scores; Redis-or-memory rate limits.

## Gaps and risks (ordered)

1. **No global spend cap.** A loop or abuse could spend the whole $100. Needs daily and monthly
   USD caps summed from `AiUsageEvent.estimated_cost_usd`, plus an `AI_ENABLED` kill switch.
2. **Candidate daily limit unenforced.** Defined, never checked.
3. **Bedrock only in the OpenUI path.** The shared provider can't use Bedrock; the OpenUI Bedrock
   path writes no usage rows and ignores budgets.
4. **No circuit breaker.** A failing provider is retried 3 times on every request.
5. **No AI result cache.** Repeated resume or job enrichment calls pay again.
6. **Model access unverified.** The Bedrock model ID follows the existing pattern and has not
   been called; the AWS account was still being verified. Bedrock pricing for the chosen model is
   unverified, so costs stay configurable estimates.
7. The brief's suggested "Amazon Ergo-1.0", Kimi K3 and GLM-5.4 are not verified here; the user
   chose Claude Haiku 5.5 on Bedrock. Nothing was downloaded or self-hosted.

## Recommended order

Phase 1 (this change): kill switch, global USD caps, candidate daily and monthly limits, circuit
breaker, Bedrock as a provider of `try_complete_llm`, budget checks on the OpenUI Bedrock path.
Then: cache for resume and job enrichment, then the evaluation harness (synthetic data only)
before any phase that spends money.
