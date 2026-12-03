# Geographic Intelligence

Module: `hireasian_ingestion/geo.py` (`GEO_EXTRACTION_VERSION = geo-1.2`)  
Applied on ingest (`enrich_job`) and via ops backfill (`POST /api/v1/ops/jobs/geo-backfill`).

### geo-1.2 fix
US state abbreviations (`CA`, `IN`, …) are mapped to the United States. They are never treated as ISO country codes (California ≠ Canada).

## Goals

Prioritize accurate enrichment for:

Pakistan, UAE, Saudi Arabia, Qatar, Kuwait, Bahrain, Oman, Singapore, Malaysia, India, Philippines, and global remote.

## Distinctions (never conflate)

| Concept | Field(s) | Rule |
| --- | --- | --- |
| Physical job location | `location`, `city`, `region`, `country`, `country_code` | From job location / description only |
| Employer headquarters | — | **Never** copied into job geo |
| Remote eligibility | `remote_scope`, `eligible_countries` | Parsed from posting text |
| Remote worldwide | `remote_scope=worldwide` | Explicit “worldwide / anywhere” language |
| Remote country-restricted | `remote_scope=country_list` + codes | Explicit country list |
| Hybrid / onsite / remote | `workplace_type` | Keyword classification |
| Confidence | `location_confidence` 0–100 | Lower when unknown |
| Provenance | `location_provenance` | Alias/iso2/city/remote tokens |

**Unknown is valid.** Blank or unparseable location → `country_code=null`, confidence capped.

## Normalization

- Country alias dictionary (UAE/KSA/USA/UK + full names).
- City → country for unambiguous cities (Dubai→AE, Karachi→PK, Bengaluru→IN, …).
- ISO-2 token recognition.
- City/region split from comma-separated ATS strings (`City, Region, Country`).

## Backfill

```http
POST /api/v1/ops/jobs/geo-backfill?only_unknown=true&reindex=true
GET  /api/v1/ops/jobs/geo-coverage
```

Returns `before` / `after` country histograms, `updated`, `geo_version`, `typesense_reindexed`.

## Schema

Migration `20261202_0011` adds `location_confidence`, `location_provenance` (other geo columns from Phase 4 `0009`).
