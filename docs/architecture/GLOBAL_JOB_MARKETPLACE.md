# Global Job Marketplace

Phase 6 turns HireAsian’s verified ingestion pipeline into a candidate-facing marketplace: search, geographic intelligence, discovery, honest presentation, and measurable ranking signals.

## What already worked (Phase 6.1 audit)

| Surface | Status |
| --- | --- |
| Discover swipe deck | Working — loads `/api/v1/jobs`, swipe → `/api/v1/swipes` |
| Job detail | Working — `/api/v1/jobs/{id}`, closed → 410 |
| Saved jobs | Working — `/api/v1/saved` |
| Applications | Working — prepare/apply flows |
| Typesense | `jobs_v2` existed; upgraded to **`jobs_v3`** with geo/salary facets |
| JobOut | Core fields stable; marketplace fields optional |
| Filters (pre-6) | Limited free-text + active-only |
| Pagination | Limit present; offset/meta/total expanded in Phase 6 |

Do **not** rebuild those paths — extend them.

## Architecture

```
Adapters → upsert/enrich → jobs + job_sources
                ↓
         Typesense jobs_v3  ←→  GET /api/v1/jobs (filters, sort, pagination)
                ↓
         Discover / Detail / Related / Saved / Swipes
                ↓
         Analytics events (search, impressions, clicks, decisions)
```

## Search contract

`GET /api/v1/jobs` supported filters (also returned in `meta.supported_filters`):

- `q`, `country_code`, `workplace_type`, `employment_type`, `seniority`
- `salary_min`, `salary_max`, `salary_currency`
- `city`, `company`, `industry`, `skills`, `posted_after`
- `exclude_swiped`, `sort` (`recent` | `relevance` | `salary_desc` | `fit`)
- `limit`, `offset`

Backend preference: Typesense `jobs_v3` → Postgres ILIKE fallback. Never advertise a filter the backend cannot apply.

## Discovery

- Search-first list API + swipe mode (`exclude_swiped=true` omits prior decisions when authenticated).
- Related jobs: `/api/v1/jobs/{id}/related` (company + skill overlap + country/remote).
- Presentation shows unknowns honestly (no invented logos/salaries).
- Source attribution + last verified when available.

## Ranking (transparent)

Signals recorded for evaluation (see `JOB_SEARCH_RELEVANCE.md`):

1. Text relevance (Typesense `_text_match` or Postgres match)
2. Skill overlap / fit score when profile exists
3. Recency (`fetched_at`)
4. Location / workplace preference when profile provides them
5. Data quality (`location_confidence`, salary disclosure)

Missing optional profile data is **not** penalized — fit stays `null`.

## Integrity rules

- No fabricated job supply or employer logos.
- Never treat employer HQ as job location.
- Unknown country remains valid.
- Expired/inactive jobs excluded from search; detail returns 410 with similar roles.
- Remotive stays on legal hold; only verified boards feed production supply.
