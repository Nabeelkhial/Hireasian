# AI Release Readiness (2026-12-10)

**Verdict: not ready for production AI.** The app is safe to ship with AI off (`AI_ENABLED=false`)
or with the guardrails below; it is not ready to turn AI on for real users until the blockers
are cleared.

## Done and verified offline

- One model path with kill switch, daily/monthly USD caps, per-candidate limits, circuit breaker,
  per-candidate cache, usage logging without prompts. 365 API tests pass.
- Bedrock (Claude Haiku 5.5) provider wired; non-AI fallback everywhere.
- Offline evals, all at $0: job extraction (skills 1.00, salary 1.00), resume parsing (roles,
  employers, degrees, skills all 1.00), application-answer routing (15/15 stopped), matching
  (300 pairs, no bad match in top 10). Six real bugs found and fixed along the way.
- AI-written answers are never sent before the candidate approves them.
- Security review: three holes fixed (see `AI_SECURITY_REVIEW.md`).

## Blockers

| # | Blocker | Who |
| --- | --- | --- |
| 1 | AWS account verification and Bedrock access to the model ID | you |
| 2 | ~~Bedrock key~~ the EC2 server's IAM role is the credential (`deploy/aws/iam-policy.json`) | you, when creating the server |
| 3 | First paid run of the evals (estimated about $0.10, unmeasured) | me, after 1-2 |
| 4 | Real per-token price set in `AI_COST_INPUT_PER_MTOK` / `AI_COST_OUTPUT_PER_MTOK` | after 3 |
| 5 | ~~Hold applications with new AI drafts for approval~~ done 2026-12-10 | |
| 6 | AWS budget alerts at $10, $50, $80 | you, in the AWS console |

## Launch settings

```
AI_ENABLED=true
AI_PROVIDER=bedrock
AI_MODEL=us.anthropic.claude-haiku-5-5
AI_DAILY_BUDGET_USD=2
AI_MONTHLY_BUDGET_USD=20
AI_CANDIDATE_DAILY_LIMIT=40
AUTO_SUBMIT_LIVE=        # off until a live test on one real form; AI drafts are held for approval either way
```

Rollback: set `AI_ENABLED=false`. No deploy or migration needed; every feature falls back.
