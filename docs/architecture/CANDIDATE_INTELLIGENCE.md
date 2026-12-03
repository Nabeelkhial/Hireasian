# Candidate Intelligence

Phase 7 adds a normalized, scrubbed intelligence layer on top of existing candidate/resume systems.

## Audit summary (Phase 7.1)

### Already working (preserved)

| Component | Location |
| --- | --- |
| Candidate model | `app/models/candidate.py` — profile JSON, resume_facts, resume_document, entitlements |
| Onboarding prefs | Mobile → `profile`: roles, locations, workModes, industries, skills, seniority, salaryBand, nextGoal… |
| Resume upload/parse | `POST /resumes` → heuristic `cv_parse` via AI gateway |
| Fact confirmation | `PUT /resumes/facts` — candidates correct extraction |
| Fit scoring (legacy UI) | `services/fit.py` + `modules/matching/score.py` scrubbed view |
| Applications tailor | Deterministic cover letter / excerpt from **confirmed** facts only |
| Swipes / saved | `device_id` keyed; saved = interested/priority |
| Privacy scrub | `PROTECTED_KEYS` stripped before ranking |

### Gaps closed in Phase 7

- Versioned matching engine `match-1.0` with explanations
- Normalized intelligence snapshot `intel-1.0`
- Recommendations API with reasons + exclusion of dismissed/applied
- Resume gap / completeness analysis (review-only)
- Career assistant with history, injection guard, usage meter
- Fixed `exclude_swiped` (was querying nonexistent `Swipe.candidate_id`)
- Saved jobs now use `score_for_candidate` (facts + scrubbed view)

## Normalized profile (`GET /api/v1/me/intelligence`)

Supports:

- Current / previous roles, years of experience (from stated stage only)
- Skills with confidence + provenance
- Education, certifications, projects, languages (explicit only)
- Industries, seniority
- Preferred countries/cities, workplace & employment preferences
- Salary expectation (when provided)
- Work authorization **only if explicitly stored**
- Career objectives
- Profile completeness (0–100)
- Extraction provenance + last updated

**Never inferred:** gender, ethnicity, religion, nationality, age, name-as-rank-signal, right-to-work unless user-provided.

## Correction path

Candidates correct extraction via existing resume fact review (`confirmed` toggles) and `PATCH /auth/me` profile merges.
