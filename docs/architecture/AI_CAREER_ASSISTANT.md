# AI Career Assistant

Replaces the mobile “coming soon” stub with a real, privacy-aware assistant.

## Endpoints

| Method | Path | Auth |
| --- | --- | --- |
| `POST` | `/api/v1/assistant/chat` | Bearer candidate |
| `GET` | `/api/v1/assistant/conversations/{id}` | Owner only |

## Capabilities

Answers (deterministic + gateway-metered):

- Which jobs should I apply to? → `match-1.0` recommendations
- Why is this job a good match? → explanation for `job_id`
- What skills am I missing? → resume / job gap analysis
- How can I improve my resume? → completeness + ATS notes
- Interview prep → advisory checklist (no invented stories)
- Preference-aligned opportunities

Every reply includes:

- `facts` — verified from profile / jobs / swipes / applications
- `recommendations` — clearly advisory
- `disclaimer`
- `algorithm_refs`

## Safety

- Prompt-injection regex redaction
- Conversation isolation by `candidate_id`
- Daily soft limit: 40 user messages / UTC day (429)
- No cross-candidate data access
- Employer-facing APIs do not expose chat

## Provider abstraction

All generation goes through `ai_gateway.complete(task="career_assistant", …)`.  
Without a live LLM key, a deterministic handler returns schema-valid output so evals and metering work offline.

## Storage

Migration `20261202_0012`: `ai_conversations`, `ai_messages` (content + `meta` JSON).
