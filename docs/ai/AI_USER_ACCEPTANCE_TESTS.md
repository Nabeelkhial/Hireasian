# AI user acceptance tests

Synthetic accounts only (`*.example.com`). No real PII.

## Setup

### Candidate (API / mobile)

```bash
# API running on :8000
curl -s -X POST http://127.0.0.1:8000/api/v1/auth/register \
  -H 'Content-Type: application/json' \
  -d '{"email":"p14ui-cand@example.com","password":"password1","first":"Pat"}'
# Use access_token for Authorization Bearer
```

Mobile UI: `apps/mobile/app/(tabs)/career.tsx` (Expo). Empty / loading / error banner states present in code; empty-state copy added in Phase 14.

### Employer (web)

```bash
curl -s -X POST http://127.0.0.1:8000/api/v1/employer/auth/register \
  -H 'Content-Type: application/json' \
  -d '{"email":"p14api@acme.example.com","password":"password1","company_name":"P14 API Org"}'
```

Web: `http://127.0.0.1:3000/employer/login` → Assistant.

**Groq:** configure a **rotated** `GROQ_API_KEY` in gitignored `.env.docker` only. Do not paste keys into chat.

---

## Candidate checklist

| # | Case | Result (2026-12-02) |
| --- | --- | --- |
| 1 | Open career assistant | **IMPLEMENTED BUT NOT LIVE VERIFIED** (Expo web not exercised; screen code + empty state verified) |
| 2 | Submit career question | **IMPLEMENTED AND TESTED** (API) — offline deterministic while key empty |
| 3 | Real Qwen response | **BLOCKED BY EXTERNAL DEPENDENCY** (key rotation not verified; env key cleared) |
| 4 | Follow-up | **IMPLEMENTED AND TESTED** (same `conversation_id`) |
| 5 | Conversation context / history | **IMPLEMENTED AND TESTED** (4 messages after 2 turns) |
| 6 | Job-match explanation | **IMPLEMENTED AND TESTED** (API + offline eval suite) |
| 7 | Skill-gap analysis | **IMPLEMENTED AND TESTED** (API intents) |
| 8 | Interview preparation | **IMPLEMENTED AND TESTED** (API intents) |
| 9 | Resume suggestions | **IMPLEMENTED AND TESTED** (API + resume-intelligence) |
| 10–13 | Loading / error / empty / retry | Empty + loading in mobile code **IMPLEMENTED AND TESTED** (unit/UI code); live Expo **NOT LIVE VERIFIED** |
| 14 | Mobile responsive | Mobile layout uses 44px targets / flexShrink 0 — **IMPLEMENTED BUT NOT LIVE VERIFIED** on device |

Evidence: `docs/ai/evidence/candidate_api_uat.json`

---

## Employer checklist

| # | Case | Result |
| --- | --- | --- |
| 1 | Open recruiter assistant | **IMPLEMENTED AND TESTED** (browser) |
| 2 | Generate JD | **IMPLEMENTED AND TESTED** — offline draft returned; advisory disclaimer shown |
| 3 | Improve existing JD | **IMPLEMENTED BUT NOT LIVE VERIFIED** (task uses prompt; no separate improve task id) |
| 4–7 | Summarize / fit / compare / interview Q | **IMPLEMENTED AND TESTED** (API offline handlers + Phase 13/14 tests); browser not fully walked for each |
| 8 | Pipeline info | Tool `retrieve_ats_pipeline` **IMPLEMENTED AND TESTED** (unit); UI task not dedicated |
| 9 | Follow-up | Single-shot form UX — conversation follow-up **NOT REQUIRED** / N/A as multi-turn chat |
| 10 | Org isolation | **IMPLEMENTED AND TESTED** (tool tests) |
| 11 | Loading / error / empty / retry | **IMPLEMENTED AND TESTED** — empty copy, “Assistant is thinking…”, ErrorState retry re-submits |
| 12 | Mobile 390×844 | **IMPLEMENTED AND TESTED** (browser device metrics) — evidence `employer_assistant_mobile_390.png` |

Evidence: `docs/ai/evidence/employer_assistant_jd_draft.png`, `employer_assistant_mobile_390.png`

### Advisory confirmation

UI subtitle: “No autonomous rejection.” Output disclaimer: humans make hiring decisions. Offline draft does not send offers or change ATS stages.
