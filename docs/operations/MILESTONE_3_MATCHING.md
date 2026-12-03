# Milestone 3 — Matching & discovery (lab)

**Status:** Lab slice implemented · no production deploy  
**Tests:** `services/api/tests/test_milestone_3_rank_additive.py`

## What changed

| Area | Change |
| --- | --- |
| Shadow ranker | `modules/matching/rank_additive.py` — `RANK_ALGORITHM_VERSION = rank-2.0` |
| Recommendations | `GET /api/v1/recommendations?shadow_rank=1` adds `shadow_rank` per item + meta |
| Default path | Sorting and `fit_score` still **match-1.0**; no `shadow_rank` field without query flag |

## Preserved

- `MATCH_ALGORITHM_VERSION == match-1.0`
- `engine.py` weight table `W` unchanged
- No hire-probability framing

## How to use (lab)

```http
GET /api/v1/recommendations?mode=best&limit=10&shadow_rank=1
Authorization: Bearer …
```

Response items include optional `shadow_rank.shadow_score` with component breakdown (freshness, skill coverage, read-only match fit).

## Not in this milestone

- Promoting rank-2.0 to default discover sort
- Live shadow metrics pipeline (R033)