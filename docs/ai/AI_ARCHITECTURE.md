# AI Architecture

AI is an add-on. Every feature has a deterministic result first; a model call, when allowed,
only enriches it. If AI is off, over budget or failing, the app still works.

## One path for every model call

```
feature (resume, career assistant, apply drafts, recruiter assistant, tool loop)
  -> try_complete_llm(task, prompt, session, candidate_id)      app/modules/llm/provider.py
       1. cache lookup (candidate-scoped, tool-free calls)       app/modules/llm/cache.py
       2. spend guard: AI_ENABLED, USD caps, candidate limits     app/modules/llm/limits.py
       3. circuit breaker (5 failures -> 60 s pause)
       4. provider: Bedrock Converse (AI_PROVIDER=bedrock) or any OpenAI-compatible endpoint
  -> usage_from_llm_result -> ai_usage_events (tokens, estimated cost, status; no prompts)
  -> caller keeps the deterministic result unless status == "ok"
```

The generative-UI assistant (`app/api/v1/openui.py`) streams from Bedrock directly, and runs the
same spend guard before the call and records usage after it.

## Provider

| Setting | Value |
| --- | --- |
| Default provider for launch | Amazon Bedrock, `AI_PROVIDER=bedrock` |
| Model | Claude Haiku 5.5, `us.anthropic.claude-haiku-5-5` (Bedrock access not yet verified) |
| Credentials | `AWS_BEARER_TOKEN_BEDROCK` or an IAM role, read by boto3 from the environment |
| Fallback provider | none; a failed call falls back to the deterministic result |

## What the model may touch

- Read-only tools only (`app/modules/ai_tools/registry.py`): profile summary, job details, match
  explanation, application status, job search; for employers, their own organisation's
  applicants and pipeline. Each tool re-checks the caller's identity. No tool writes, submits or
  runs SQL.
- Resumes, job descriptions and employer form questions enter prompts inside an untrusted-content
  fence (`app/modules/assistant/security.py`).
- AI-drafted answers are held until the candidate approves them in "Finish these"; only
  approved answers (`user_verified`) are ever filled into an employer's form.
- The model never decides to submit an application. Submission is a separate, consent-gated step,
  and live submission stays off (`AUTO_SUBMIT_LIVE` unset).

## Matching

Matching (`app/modules/matching/engine.py`, `match-1.0`, frozen) uses no model. It scores eight
weighted dimensions from the candidate's own evidence, excludes protected attributes by
assertion, and explains every score (skills matched and missing, location, salary, concerns).
