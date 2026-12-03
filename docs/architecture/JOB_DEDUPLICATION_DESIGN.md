# Job deduplication design

**Phase:** 4.2 / 4.6  
**Code:** `hireasian_ingestion/dedupe.py`, `urls.py`, `fingerprint.py`, `upsert.py`

## Layers

| Layer | Signal | Auto-merge? |
| --- | --- | --- |
| 1 Exact identity | `(source, source_job_id)` via `job_sources` or `jobs` | Yes |
| 2 URL normalization | `canonical_url` after stripping tracking params, www, trailing slash | Yes |
| 3 Content fingerprint | SHA-256 of normalized title + company + location + description | Yes **if** same normalized company |
| 4 Near-duplicate | Same company + title Jaccard ≥ 0.85 | **No** (group id only). Merge only if Jaccard ≥ 0.95 **and** same canonical URL |

## URL normalization rules

- Lowercase host; strip leading `www.`
- Drop `utm_*`, `gclid`, `fbclid`, `gh_src`, `lever-source`, etc.
- Preserve meaningful query params (sorted)
- Reject non-http(s) URLs

## Source reconciliation

1. Every successful upsert writes/updates a `job_sources` row.
2. Canonical `jobs.source` / `external_id` stay as the **first-seen** primary identity.
3. Longer non-empty descriptions win on merge; empty fields are never invented.
4. **Expiry:** missing board sync increments `job_sources.consecutive_misses`. At threshold, mark source inactive.
5. Canonical job expires **only when no `job_sources` row remains active** (and legacy miss threshold on the job).
6. Reactivation: a confirming active source clears quarantine-free expired jobs.

## Conflict policy

| Conflict | Resolution |
| --- | --- |
| Title differs across sources | Prefer most recently verified content hash change |
| Description length differs | Prefer longer non-empty text |
| One source gone, another present | Keep active |
| Quarantine quality failure | `status=quarantined`, `is_active=false` |
| Near-dup similar titles | Separate jobs; share `deduplication_group_id` when flagged |

## What we deliberately do not do

- Merge solely because titles match
- Scrape LinkedIn/Indeed for cross-board identity
- Discard source attribution when merging
