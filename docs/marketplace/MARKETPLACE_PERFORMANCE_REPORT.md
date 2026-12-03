# Marketplace performance report

Date: 2026-12-02  
Script: `services/api/scripts/benchmark_marketplace.py`

## Policy

**No infrastructure changes without a measured bottleneck.** Scale Typesense, read replicas, or caching only after this script (or equivalent APM) shows p95 regression on named paths.

## Script behavior

| Aspect | Detail |
| --- | --- |
| Purpose | Measure HTTP latency of marketplace-related endpoints against a **running** API |
| Traffic | Does **not** synthesize load beyond repeated GETs — does not invent users or jobs |
| Default base | `API_BASE` env (default `http://localhost:8000`) |
| Ops paths | Requires `HIREASIAN_OPS_TOKEN` → sent as `X-Ops-Token` |
| Samples | **21** requests per path (`timed()` helper) |
| Stats | `p50_ms`, `p95_ms`, `mean_ms`, `error_rate` |

### Paths benchmarked

| Path | Auth |
| --- | --- |
| `/api/v1/health` | none |
| `/api/v1/jobs?limit=20` | none |
| `/api/v1/marketplace/taxonomy` | none |
| `/api/v1/marketplace/inventory` | ops |
| `/api/v1/marketplace/funnels/candidate?days=30` | ops |
| `/api/v1/marketplace/funnels/employer?days=30` | ops |

If ops token missing, inventory/funnel paths recorded as `skipped: true` with reason.

Output: JSON to stdout with `api_base`, `results[]`, note that figures are local-only — not an SLA.

### Usage

```bash
cd services/api
export HIREASIAN_OPS_TOKEN="your-ops-token"
export API_BASE="http://localhost:8000"
python scripts/benchmark_marketplace.py
```

## Results

Measured 2026-12-02 against Compose API `http://localhost:8000` (n=21 per path). **Local only — not a production SLA.**

| Path | p50 (ms) | p95 (ms) | error_rate |
| --- | --- | --- | --- |
| `/api/v1/health` | 1.8 | 3.55 | 0.0 |
| `/api/v1/jobs?limit=20` | 31.79 | 61.83 | 0.0 |
| `/api/v1/marketplace/taxonomy` | 1.57 | 2.33 | 0.0 |
| `/api/v1/marketplace/inventory` | 18.58 | 20.18 | 0.0 |
| `/api/v1/marketplace/funnels/candidate?days=30` | 15.54 | 25.0 | 0.0 |
| `/api/v1/marketplace/funnels/employer?days=30` | 17.06 | 21.67 | 0.0 |

### Bottleneck read

Highest p95 among measured paths: **job discovery list** (~62 ms), not funnel/inventory. **No new search infrastructure justified** at this scale.
- Job list latency includes existing search/SQL path — not introduced by Phase 10.

## Compose baseline load

~1614 sourced jobs, ~20 candidates, empty `marketplace_events` until post-migration traffic — benchmark reflects **low** event volume initially.