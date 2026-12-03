# Phase 22 — Corridor inventory (Pakistan → GCC pilot)

**Source:** live Compose `GET /api/v1/ops/marketplace/corridor-inventory`  
**Captured:** 2026-12-02 after API rebuild with Phase 22 code  
**Ops auth:** `X-Ops-Token` (dev Compose default)

## Snapshot

| Metric | Value |
| --- | ---: |
| Active jobs (total) | 1,619 |
| Active jobs — sourced / aggregated | 1,618 |
| Active jobs — employer-owned | 1 |
| Verified organisations | 1 |
| Missing salary (active) | 1,451 |
| Missing location text (active) | 3 |
| Unknown country_code (active) | 323 |

### Corridor active jobs (country_code + location text heuristics)

| Code | Active jobs |
| --- | ---: |
| PK | 3 |
| AE | 6 |
| SA | 0 |
| QA | 0 |
| SG | 62 |
| MY | 2 |
| IN | 52 |
| PH | 0 |

**Priority supply gaps (zero corridor count):** SA, QA, PH

### By source

| Source | Active |
| --- | ---: |
| greenhouse | 1,413 |
| lever | 104 |
| remoteok | 101 |
| hireasian | 1 |

### By workplace_type

| Type | Active |
| --- | ---: |
| unknown | 633 |
| hybrid | 482 |
| remote | 465 |
| onsite | 39 |

## Honest reading

- Aggregated Greenhouse/Lever/RemoteOK inventory ≠ employer-owned pilot supply.
- Pakistan / UAE liquidity is thin for a Pakistan→GCC pilot (3 PK, 6 AE).
- Saudi Arabia and Qatar are empty in current inventory.
- Unknown country codes (323) stay **unknown** — HQ is never invented.
- Missing salary (1,451) must not be treated as salary-compatible in matching or autonomous policy.

## Product / ops actions (not scraping expansion)

1. Prioritise verified employer postings in AE/SA/QA and remote-worldwide roles open to PK talent.
2. Improve country_code coverage on ingest without inventing locations.
3. Prefer salary-disclosed postings where boards provide them.
4. Track employer-owned vs sourced separately in every ops report.

## Endpoint

```http
GET /api/v1/ops/marketplace/corridor-inventory
X-Ops-Token: <ops token>
```
