# Step 3 — Implementation plan (pre-edit)

**Date:** 2026-12-02  
**Conflict check:** Step 2 D12 said pure functions before migration; Step 3 brief now requires additive snapshot persistence. **Resolution:** implement pure analyze engine first, then additive `resume_analysis_snapshots` table (smallest compatible persistence).

## Slice

| Build | Defer |
| --- | --- |
| Snapshot analyze over `resume_facts` | Career Potential |
| HA-native taxonomy seed + adapter contracts (no ESCO/O*NET import) | Full ESCO/O*NET packs |
| Evidence-backed skills + classifications | RJ-2.x / match changes |
| Chronology primitives | OCR / parser rewrite |
| RQ-2.0.0 score + ruleset | Mobile full rewrite |
| API: latest snapshot, quality, skills, re-analyze, skill review | Speculative endpoints |
| 30+ labelled fixtures + tests | Production deploy |

## Files (additive)

- `app/modules/resume_intelligence_v2/*`
- `app/models/resume_intelligence.py`
- `alembic/versions/20261202_0023_resume_intelligence_v2.py`
- `app/api/v1/intelligence.py` (additive routes only)
- `tests/test_resume_intelligence_v2*.py` + fixtures
- docs listed in brief

## Preserve

Candidate, resume_facts, PUT facts, PROTECTED_KEYS, intel-1.0, match-1.0, Phase 21/22, missing_salary defect untouched.

## Mobile

API-first; wire only if low-risk additive screen/section; else defer with note.
