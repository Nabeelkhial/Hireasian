# Career Potential Intelligence (CPI / cp-2.0.0)

**Status:** Implemented (Step 7) · **Production:** prohibited until human review  
**Paid AI:** none · **ESCO/O*NET import:** not used  

## Purpose

Explain evidence-backed career pathways, transferable capabilities, skill gaps, and candidate-owned development plans.

CPI is **not** Resume Quality, RI V2 scoring, match-1.0, JSRI, resume tailoring, or the AI Career chat assistant.

## Architecture

```
resume_facts ──► RI evidence (build_skill_evidence)
                      │
                      ▼
              career profile (cp-2.0.0)
                      │
         ┌────────────┼────────────┐
         ▼            ▼            ▼
   pathways     skill gaps    readiness
   (seed)       (cpi-gaps)    (cpi-readiness)
         │
         ▼
 career_potential_snapshots
         │
         ▼
 career_development_plans (candidate-owned)
```

## Versions

| Pin | Value |
| --- | --- |
| Engine | `cp-2.0.0` |
| Pathway ruleset | `cpi-pathways-1.0.0` |
| Occupation pack | `occ-ha-native-2026.12.02.s7` |
| Readiness | `cpi-readiness-1.0.0` |
| Gaps | `cpi-gaps-1.0.0` |

## APIs

Under `/api/v1/me/career-potential/v2`:

- `GET /` · `POST /analyze` · `GET /snapshots` · `GET /snapshots/{id}`
- `GET /pathways` · `GET /pathways/{id}`
- `POST/GET/PATCH /plans` · `POST /plans/{id}/milestones`

## Rules

- No universal employability score (`overall_employability_score: null`)
- No hire/promotion/salary guarantees
- No protected-attribute inference; no prestige ranking
- No career-gap penalties
- Certification ≠ competence; title ≠ seniority
- Plans never silently mutate resume facts
- Employer access: none without future explicit authorisation

## Migration

`20261202_0027` — `career_potential_snapshots`, `career_development_plans`
