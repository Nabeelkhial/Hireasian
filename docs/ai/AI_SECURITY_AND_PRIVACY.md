# AI security and privacy

## Trust boundaries

| Content | Trust |
| --- | --- |
| System policy prompts | Trusted (code) |
| Platform DB facts (own profile, own apps, org ATS) | Trusted after authZ |
| User chat text | Untrusted |
| Resume uploads / resume text | Untrusted documents |
| Job descriptions | Untrusted documents |
| Tool arguments from the model | Untrusted — validated + allowlisted |

## Controls

1. **Prompt injection** — `modules/assistant/security.py` scrubs user text; documents wrapped in `UNTRUSTED_*` fences.
2. **Resume / JD injection** — enrichment and assistant prompts mark document bodies as non-instructional.
3. **Cross-org leakage** — employer tools require `organization_id` match on jobs/ATS rows.
4. **Candidate isolation** — candidate tools only operate on `candidate_id` / `owner_key` from the auth context.
5. **Unauthorized tools** — explicit allowlist; unknown tools (e.g. `execute_sql`) rejected.
6. **No direct SQL / URL fetch** — tools call existing service modules only.
7. **Secrets** — API keys redacted from error details; never returned in assistant JSON.
8. **Token budgets** — prompt char cap; candidate daily chat limit (40); employer AI rate limits (30/min user, 60/min IP).
9. **Tool loops** — max 4 iterations (`max_tool_iterations`).
10. **Malformed JSON** — provider returns `failed`; gateway schema validation rejects bad structured outputs.
11. **Consequential actions** — reject / hire / send offer are **not** exposed as tools.

## Privacy

- Ordinary usage logs omit prompt/response bodies.
- Resume enrichment never auto-overwrites profile fields (`profile_overwrite: false`).
- Match scores are never phrased as hire probability.

## Rotate keys

If a Groq key is pasted into chat, tickets, or logs: **rotate it in the Groq console immediately** and update server env only.
