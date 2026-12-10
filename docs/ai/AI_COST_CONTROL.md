# AI Cost Control

Budget: $100 of cloud credit. These controls exist so that no bug, loop or abusive account can
spend more than a small, configured amount, and so the app keeps working when AI is off.

## The one gate

Every model call goes through `try_complete_llm` (`app/modules/llm/provider.py`), and the
generative-UI assistant's Bedrock route (`app/api/v1/openui.py`) checks the same guard. Before any
provider is called, `budget_block_reason` (`app/modules/llm/limits.py`) refuses the call when:

| Check | Setting | Default |
| --- | --- | --- |
| Kill switch | `AI_ENABLED` | `true` |
| Global spend today | `AI_DAILY_BUDGET_USD` | $2 |
| Global spend this month | `AI_MONTHLY_BUDGET_USD` | $20 |
| Calls by one candidate today | `AI_CANDIDATE_DAILY_LIMIT` | 40 |
| Calls by one candidate this month | `AI_CANDIDATE_MONTHLY_LIMIT` | 300 |
| Provider keeps failing | `AI_BREAKER_THRESHOLD` failures, then `AI_BREAKER_COOLDOWN_SECONDS` pause | 5, 60 s |

A refused call returns `status: "blocked"`; every caller then uses its deterministic result
(resume analysis, match explanation, saved answers), so non-AI features never break. The assistant
shows "You've reached today's AI limit" (429) or "The AI assistant is paused for now" (503).
A cap set to `0` is off. There is no fallback provider: a blocked call never moves to another,
more expensive model.

Other limits already in place: input capped at 12,000 characters, output at the caller's
`max_tokens` (300 to 800), 30 s timeout, at most 2 to 3 attempts, assistant 30 requests/hour,
resume upload 30/hour.

## What is counted

Spend is the sum of `estimated_cost_usd` in `ai_usage_events`, computed from the provider's
token counts and `AI_COST_INPUT_PER_MTOK` / `AI_COST_OUTPUT_PER_MTOK`. **These are estimates,
not provider bills.** Set both from the Bedrock price page for the chosen model before launch; the
defaults ($0.15 / $0.60 per million tokens) are deliberately above Claude Haiku 5.5's first-party
price ($0.10 / $0.50) so the cap trips early rather than late. Bedrock's own price for this model
has not been verified. Usage rows never contain prompts or answers.

Budget alerts in AWS are notifications, not hard limits. The caps above are the hard limit.

## Budget plan (ceilings, not targets)

| Use | Ceiling |
| --- | --- |
| Connectivity and smoke tests | $10 |
| Resume intelligence evaluation | $25 |
| Job intelligence and matching evaluation | $20 |
| Application copilot evaluation | $15 |
| Regression and load tests | $10 |
| Reserve | $20 |

With the default caps, the whole credit cannot go in less than five months ($20/month), and no
single day can exceed $2.

## Estimated cost per use (assumed prices, not measured)

At the default estimate rates, using the per-task token estimates in `ai_gateway/gateway.py`:

| Operation | Tokens in / out | Estimated cost |
| --- | --- | --- |
| Resume intelligence enrichment | 2,000 / 600 | $0.0007 |
| Career assistant answer | 2,500 / 800 | $0.0009 |
| Application free-text draft | 1,500 / 300 | $0.0004 |

A candidate who uploads one resume, asks 30 questions and drafts 10 answers a month costs about
$0.03. The generative-UI assistant sends a longer system prompt; its real size has not been
measured. All of this is unverified until the first real calls show actual token counts.

## Cache

Candidate-scoped, tool-free answers are cached (`app/modules/llm/cache.py`): Redis when
`REDIS_URL` answers, else an in-process store. The key hashes the candidate, task, provider,
model, full prompt and output limit, so a changed prompt or model misses by itself and no
candidate can receive another's answer. A hit costs $0, is logged as `cached`, does not count
toward the candidate's limits, and is served even when the budget is used up.
`AI_CACHE_TTL_SECONDS` (default 7 days; 0 turns caching off).

## Not done yet

- Reading actual charges from AWS (Cost Explorer) to compare with estimates.
- AWS budget alerts: set one at $10, $50 and $80 in the AWS console; needs account access.
