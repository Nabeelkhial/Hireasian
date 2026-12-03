# Milestone 2 — Interview Intelligence (lab)

**Engine:** `ii-1.0.0`  
**Status:** Lab / additive  
**Production deploy:** Not required for this milestone

## Scope

Deterministic interview prep and **text** mock interviews grounded in:

- Job listing skills and metadata (`Job.skills`, title, company)
- **Confirmed** resume facts only (`story_seeds`, STAR integrity flags)

Does **not** change match-1.0, RI, JSRI, tailor (`tailor-1.0.0`), or CPI (`cp-2.0.0`).

## API

| Method | Path | Entitlement |
| --- | --- | --- |
| POST | `/api/v1/jobs/{job_id}/interview-prep/plan` | Active plan + ready resume (`402` / `422`) |
| POST | `/api/v1/interview-mock/sessions` | Same |
| POST | `/api/v1/interview-mock/sessions/{id}/answers` | Same |
| GET | `/api/v1/interview-mock/sessions/{id}` | Same |

`GET /entitlements` and `/auth/me` expose `can_mock_interview` (mirrors `can_prepare`).

## Module layout

`services/api/app/modules/interview_intelligence/`

- `questions.py` — 5–8 job-grounded questions
- `story_seeds.py` — anchors from confirmed facts
- `star_eval.py` — STAR heuristics + unsupported number/employer flags
- `sessions.py` — plan + session persistence helpers

## Persistence

Alembic revision **`20261202_0028`**

- `interview_mock_sessions`
- `interview_mock_answers`

## Mobile

- `apps/mobile/app/career/mock-interview.tsx` — text mock (CMock-aligned)
- `apps/mobile/lib/interview/prep.ts`
- Linked from Career tab (`/(tabs)/career.tsx`); pass `jobId` query param from a job to start

## Honesty

Copy matches design handoff: practice feedback does not predict real interview scores. Invented employers/metrics are flagged, not rewritten into the resume.