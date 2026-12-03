# Job-Specific Resume Intelligence (JSRI / rj-2.0.0)

**Status:** Implemented (Step 6) · **Production:** prohibited until human review  
**Paid AI:** none  

## Purpose

Explain how a candidate’s **resume evidence** relates to a **specific job’s requirements**.

JSRI is a third product alongside:

| Product | Version | Role |
| --- | --- | --- |
| Resume Quality | `rq-2.0.0` | Document clarity (candidate-only) |
| Job Match | `match-1.0` | Marketplace compatibility / ranking inputs |
| JSRI | `rj-2.0.0` | Requirement ↔ evidence explanation for one job |

These scores/indicators are **never collapsed**.

## Architecture

```
Job (canonical) ──► req-extract-1.0.0 ──► requirements[]
Candidate facts ──► RI evidence graph ──► evidence-map-1.0.0
                                              │
                                              ▼
                                    coverage-1.0.0 + readiness
                                              │
                                              ▼
                         job_resume_analysis_snapshots (candidate-owned)
                                              │
                                              ▼
                    GET /api/v1/jobs/{id}/resume-analysis/v2
                         (+ labelled match_1_0 block)
```

### Module layout

- `services/api/app/modules/job_specific_ri/` — extraction, mapping, coverage, improvements, analyze, service
- `services/api/app/models/job_resume_intelligence.py` — `JobResumeAnalysisSnapshot`
- Migration `20261202_0025`

### Versions

| Pin | Value |
| --- | --- |
| Engine | `rj-2.0.0` |
| Requirement extraction | `req-extract-1.0.0` |
| Evidence map | `evidence-map-1.0.0` |
| Coverage | `coverage-1.0.0` |

## Scoring / coverage rules

- **No** `overall_jsri_score` attractiveness number (`null` always).
- Coverage = transparent fractions over **mandatory** and **preferred** denominators.
- Demonstrated and claimed are reported **separately**.
- Missing evidence ≠ incompetence.
- No protected characteristics, prestige, gap penalties, or keyword-stuffing rewards.
- `match-1.0` is embedded as a labelled side block only — weights and `/match` unchanged.

## Application readiness

States: `enough_relevant_evidence` | `needs_clarification` | `insufficient_evidence` | `unknown`  
Describes evidence sufficiency for **this job** only. Does **not** promise interviews or hiring.

## Privacy

- Candidate auth required.
- Snapshots scoped to `(candidate_id, job_id)` with CASCADE delete.
- IDOR → 404.
- No employer exposure of JSRI snapshots.
- Improvement accept/reject records decisions only — **never** mutates `resume_facts`.

## Mobile

- Job detail CTA: “Analyse my resume for this job”
- Screen: `/job/resume-analysis/[id]`
- Discovery/swipe flow untouched.

## Related docs

- [JOB_REQUIREMENT_EXTRACTION.md](./JOB_REQUIREMENT_EXTRACTION.md)
- [JOB_EVIDENCE_MAPPING.md](./JOB_EVIDENCE_MAPPING.md)
- Ops evaluation / test report under `docs/operations/`
