# Milestone 4 — Ingestion ops (lab)

**Status:** Lab slice implemented  
**Tests:** `services/api/tests/test_milestone_4_ingestion_ops_contract.py`

## What changed

| Endpoint | Purpose |
| --- | --- |
| `GET /api/v1/ops/ingestion/metrics` | Existing snapshot (unchanged contract) |
| `GET /api/v1/ops/ingestion/freshness-summary` | Age buckets on **active** jobs by `fetched_at` |
| `GET /api/v1/ops/marketplace/corridor-inventory` | Existing corridor counts (contract test reinforced) |

All ops routes require `X-Ops-Token` (`HIREASIAN_OPS_TOKEN`).

## Freshness buckets

| Key | Meaning |
| --- | --- |
| `0_7d` | Fetched within 7 days |
| `8_30d` | 8–30 days |
| `31_90d` | 31–90 days |
| `91d_plus` | Older than 90 days |
| `unknown` | Missing `fetched_at` |

## Ops snippet

```bash
curl -s -H "X-Ops-Token: $HIREASIAN_OPS_TOKEN" \
  "$API_BASE/api/v1/ops/ingestion/freshness-summary" | jq .
```

## Preserved

- No live ATS credential changes
- No production deploy

## Not in this milestone

- Automated stale-job expiry SLOs
- Employer-owned pilot inventory targets