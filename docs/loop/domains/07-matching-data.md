# 07 Matching and job data quality

10/10 means every job card is clean, accurate and honest about location, and the fit score ranks
the jobs a candidate would actually pick at the top.

## What 10 looks like
- Descriptions are clean text; titles, companies, salaries and locations parsed correctly.
- Country and remote limits extracted from job text (`services/ingestion/hireasian_ingestion/geo.py`).
- Skills come from a real vocabulary, matched as whole words, with synonyms (JS/JavaScript).
- Fit score explained in plain words; the offline eval (`app/modules/matching/eval_*`) improves tick over tick.
- Duplicate jobs across sources are merged.

## How to look
1. Sample 30 random active jobs from `services/api/dev-real.db`; check each field by eye against `raw`.
2. Run the matching eval and the resume-intelligence gold metrics; log the numbers.
3. grep job text for leftover entities (`&amp;`, `&lt;`) and HTML.

## Open gaps
- Done 2026-12-09: lexicon +38 unambiguous tool skills (Excel/Spark/SAP/iOS cased); SKILL_ALIASES folds
  golang/postgresql/nextjs/ml/k8s/react.js/node.js/powerbi into one canonical skill in extraction and
  in the matcher (old rows listing "go"+"golang" no longer count as two requirements; any spelling is
  evidence). Still a hand list, not ESCO.
- Done 2026-12-09: salary parser reads one-figure pay ("USD 120k+", "From $120,000", "$45/hour") only with a
  currency plus a pay signal; "$2M raised" and a bare "$150,000" stay empty. Backfill rides the pending deploy.
- Duplicate postings (same title + company on two boards) are not merged.
- Production DB needs the geo-1.3 / skills / HTML backfill run (needs deploy: mark blocked until approved).
