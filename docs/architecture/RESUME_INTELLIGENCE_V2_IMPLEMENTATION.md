# Resume Intelligence V2 — Step 3 Implementation

**Status:** Implemented locally (deterministic foundation vertical slice)  
**Engine:** `ri-v2.0.0` · **RQ ruleset:** `rq-2.0.0` · **Taxonomy pack:** `tax-ha-native-2026.12.02`  
**Migration:** `20261202_0023` → table `resume_analysis_snapshots`

---

## Implemented

| Area | Detail |
| --- | --- |
| Analysis snapshot | Versioned JSON result + facts fingerprint; historical rows preserved |
| Evidence-backed skills | Claimed / demonstrated / education / certification / transferable-inferred |
| Canonical normalisation | HA-native seed + aliases; unmapped first-class IDs |
| Chronology primitives | Ranges, present, overlaps unioned; gaps not penalised |
| Resume Quality | Deterministic 0–100 with dimension breakdown |
| Candidate skill review | Confirm/reject on analysis layer; facts still via `PUT /resumes/facts` |
| API | Additive `/me/resume-intelligence/v2*` routes |
| Evaluation fixtures | 36 synthetic labelled cases |

## Deferred / blocked

| Item | Status |
| --- | --- |
| Career Potential scoring | Deferred |
| RJ-2.x job analysis | Deferred |
| ESCO/O*NET dataset import | Blocked pending licence packaging approval — adapters/attribution stubs only |
| OCR / parser rewrite | Deferred |
| Mobile insights UI | **Deferred** (API stable; avoid risky rewrite of upload/review/builder) |
| match-1.0 missing_salary fix | Known defect — untouched |
| Production deploy | Not done |

## Data model

- **SoT unchanged:** `Candidate.resume_facts` / document / file  
- **Additive:** `ResumeAnalysisSnapshot` (`candidate_id`, engine/ruleset/taxonomy versions, `source_facts_revision`, `result`, `skill_reviews`, `created_at`)  
- No second resume document model  

## API (additive)

| Method | Path |
| --- | --- |
| GET | `/api/v1/me/resume-intelligence/v2` |
| POST | `/api/v1/me/resume-intelligence/v2/analyze` |
| GET | `/api/v1/me/resume-intelligence/v2/quality` |
| GET | `/api/v1/me/resume-intelligence/v2/skills` |
| POST | `/api/v1/me/resume-intelligence/v2/skills/review` |

Existing `GET /me/resume-intelligence` (intel gap + optional LLM) unchanged.

## Compatibility

- intel-1.0 completeness unchanged  
- match-1.0 unchanged  
- Phase 21/22 tests green in Step 3 regression  
- PROTECTED_KEYS excluded from facts fingerprint / scoring narrative  

## Rollback

1. Stop calling `/v2` routes.  
2. `alembic downgrade 20261202_0022` drops snapshots only.  
3. Candidate facts unaffected.

## Module map

`services/api/app/modules/resume_intelligence_v2/` — `analyze`, `evidence`, `normalize`, `chronology`, `quality`, `taxonomy`, `service`, `versions`
