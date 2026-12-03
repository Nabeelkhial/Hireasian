# AI Recruitment Assistant

## Principle

AI assists humans. It must **not** autonomously reject or hire candidates.

## Tasks (`POST /employer/orgs/{id}/assistant`)

| Task | Behavior |
| --- | --- |
| `jd_draft` | Template JD from prompt/job title — review before publish |
| `shortlist` | Order ATS applicants by stored fit snapshot |
| `fit` | match-1.0 explanation for candidate↔job |
| `resume_summary` | Confirmed facts only |
| `interview_questions` | Advisory questions from job skills |
| `compare` | Side-by-side scores for up to 5 candidates |

Every response includes `evidence` + disclaimer.

## Provider

`ai_gateway.complete(task="recruiter_assistant")` — deterministic offline path until a live LLM is configured.

## Hiring agents (readiness)

`HiringAgentCredential`:

- Org-scoped API key (hashed)
- Explicit permissions list
- `requires_human_approval=true` always at create
- `is_active=false` by default
- Rate limit per hour
- Revocation + audit log

**No autonomous hiring decisions are enabled.**
