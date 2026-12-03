# Milestone 5 — Autonomous apply (lab)

**Status:** Lab slice implemented  
**Tests:** `services/api/tests/test_sandbox_ats_adapter.py` (+ existing Phase 21 campaign tests)

## What changed

| Area | Change |
| --- | --- |
| Sandbox adapter | `adapters/sandbox_ats.py` — faux `sbx_app_*` ids, in-memory store, **no HTTP** |
| Registry | `sandbox_ats` listed in `/autonomous-apply/capabilities` |
| Queue honesty | `GET /queue` includes `attempts[]` and `attempt_count` per application |
| Detail | `GET /applications/{id}` returns full attempt audit |
| Mobile | `autonomous-apply/campaigns.tsx` — list / create / pause; link from autonomous home |
| Mobile queue | Shows attempt count and latest attempt status when present |

## Sandbox jobs

Adapter activates when `job.source == sandbox` or tag `sandbox_ats` is present.

## Preserved

- Greenhouse/Lever remain credential-gated
- No CAPTCHA bypass; no silent applied states
- Consent still required for campaigns

## Not in this milestone

- Campaign job-runner automation
- Live Greenhouse HTTP submit
- Production deploy

## Test notes

```bash
cd services/api
pytest tests/test_sandbox_ats_adapter.py tests/test_milestone_4_ingestion_ops_contract.py \
  tests/test_milestone_3_rank_additive.py -q
```