# Phase 7 Evaluation Report — Candidate Intelligence & Matching

Date: 2026-12-02

## 1. Candidate profile fields supported

Roles, previous/current role, years of experience (from stated stage), skills (+ confidence/provenance), education, certifications, projects, languages, industries, seniority, preferred countries/cities, workplace & employment preferences, salary expectation, explicit work authorization, career objectives, looking status, notice period, completeness, extraction provenance, last updated.

## 2. Resume extraction accuracy

Heuristic parser unchanged (no live LLM). Phase 7 adds completeness / missing-info detection and job-specific gap analysis **without inventing facts**.  
Historical QA notes in `docs/qa/RESUME_AI_ACCURACY.md` still apply for parse quality.

## 3. Matching algorithm & version

**`match-1.0`** — transparent dimension scores, hard vs soft separation, version stamped on every explanation.

## 4. Scoring dimensions & weights

See `JOB_MATCHING_ENGINE.md`. Required skills 28%, preferred/keyword 10%, experience 16%, seniority 10%, location 14%, employment 6%, salary 8%, freshness 8% (renormalized; freshness alone never scores empty profiles).

## 5. Recommendation quality

Eval dataset comparative check: `strong_sg_pm` score **>** `weak_keyword_only`.  
Modes exclude dismissed + applied jobs. Reasons attached per item.

## 6. Evaluation dataset results

8 labeled cases in `eval_cases.py` — all assertions green via `test_matching_engine.py`:

| Case | Outcome |
| --- | --- |
| strong_sg_pm | score ≥ 55 |
| weak_keyword_only | score ≤ 50, hard concern |
| mismatch_skills | score ≤ 45 |
| mismatch_seniority | seniority concern |
| mismatch_location | partial logistics |
| mismatch_remote | eligibility concern |
| incomplete_profile | score null / low + limitation |
| missing_salary | salary limitation noted |

Precision@K (proxy): strong ranks above weak on score.  
No claim of improvement vs opaque AI — this **replaces** keyword-only fit with measurable dimensions.

## 7. AI assistant capabilities

Matches, explanations, skill gaps, resume tips, interview prep, preference-aligned jobs; facts vs recommendations; conversation history; injection guard.

## 8. AI usage cost

Offline estimates via gateway meter (~$1/MTok placeholder).  
`GET /ops/ai/usage` for window sum. Live provider cost TBD when keys are configured.

## 9. Latency

Unit matching: sub-millisecond per job on CPU.  
Recommendations over ≤300 jobs: typically <100 ms in tests.  
Assistant chat: <50 ms deterministic path (local).

## 10. Security results

- Protected attrs stripped (`test_fit_scrubbed`, matching tests)
- Assistant IDOR: history requires owner Bearer (401 without)
- Prompt injection blocked
- Daily assistant rate limit (40)
- No employer exposure of chat/resume facts beyond existing tailor confirmed-facts rule

## 11. Regression tests

| Suite | Result |
| --- | ---: |
| API | **75 passed** (was 63) |
| Ingestion | **33 passed** |

## 12. Remaining limitations

1. No live LLM — deterministic handlers behind gateway.
2. Resume parse quality still heuristic (OCR/scanned PDFs unsupported).
3. Salary/employment preferences underused when only qualitative bands.
4. Assistant meter is in-memory (not durable).
5. Marketplace still thin on PK/AE supply (Phase 6 limitation).
6. Dedicated saved-search UI still deferred.
7. Application “submitted” still requires destination confirmation (unchanged product rule).

## Docs

- `docs/architecture/CANDIDATE_INTELLIGENCE.md`
- `docs/architecture/JOB_MATCHING_ENGINE.md`
- `docs/architecture/AI_CAREER_ASSISTANT.md`
- `docs/operations/AI_USAGE_OPERATIONS.md`
- `docs/qa/PHASE_7_EVALUATION_REPORT.md`
