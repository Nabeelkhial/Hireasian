# Market coverage report

**Measured:** 2026-12-02 after Phase 5.1 deploy + live seed + sync-all  
**Environment:** Local Docker (`hireasian-api-1` healthy)

## Verified active boards (5)

| Company | Provider | Board ID | Live probe | Last successful sync |
| --- | --- | --- | --- | --- |
| Stripe | greenhouse | stripe | jobs=765 | yes |
| Anthropic | greenhouse | anthropic | jobs=635 | yes |
| Careem | greenhouse | careem | jobs=9 | yes (UAE/GCC priority) |
| Spotify | lever | spotify | jobs=104 | yes |
| RemoteOK | remoteok | feed | jobs=100 | yes (global remote) |

All five registered only after HTTP probe success. Zero fabricated board IDs.

## Job supply (canonical DB)

| Metric | Value |
| --- | --- |
| Active canonical jobs | **1614** |
| Boards successfully synchronized (sync-all) | **5 / 5** |
| Raw fetched (sync-all run) | **1613** |
| Sync-all duration | **44015 ms** |
| Boards with failures | **0** |

### By provider (active jobs)

| Provider | Jobs |
| --- | --- |
| greenhouse | 1410 |
| lever | 104 |
| remoteok | 100 |

### By country_code (enrichment det-1.0)

| Code | Jobs |
| --- | --- |
| unknown | 1408 |
| SG | 61 |
| IN | 51 |
| GB | 51 |
| US | 32 |
| AE | 6 |
| PK | 3 |
| MY | 2 |

Asia/MENA priority markets appear in enrichment where location text matched aliases. Most ATS payloads still lack structured country → `unknown` until further enrichment/AI (Phase 6+).

### By workplace_type

| Type | Jobs |
| --- | --- |
| unknown | 633 |
| hybrid | 479 |
| remote | 463 |
| onsite | 39 |

## Priority market status

| Market | Coverage note |
| --- | --- |
| Pakistan | 3 jobs with `PK` enrichment; Careem board active |
| UAE | Careem board; 6 `AE` enriched |
| Saudi / Qatar | No dedicated verified board yet — do not invent |
| Singapore / India | Present via Stripe/Anthropic/Spotify location text |
| Global remote | RemoteOK feed (100) + remote workplace classification |

## Important

**Board count ≠ job supply.** Five boards yielded 1614 active canonical jobs after dedupe/upsert. Expanding to 50/250/1000 boards requires additional **verified** discovery — not guessed slugs.
