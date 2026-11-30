# Open-source job ingestion audit

**Date:** 2026-12-01  
**Checklist:** Master blueprint §35  
**Labels:** ADOPT | EXTRACT | REFERENCE | REJECT

## Summary decision

HireAsian will **own a unified Python ingestion pipeline** (Scrapy/httpx workers → normalize → dedupe → Postgres). We will **not** deploy the shortlisted projects as production systems.

| Shortlist name | Verified repo / mapping | License | Decision |
| --- | --- | --- | --- |
| FreeHire | [strelov1/freehire](https://github.com/strelov1/freehire) | MIT | **REFERENCE** (architecture); commercial hosted API needs paid plan |
| Job Forager | No verified official repo under that name | — | **REJECT** (unidentified) |
| Job Radar | [docaohieu2808/job-radar](https://github.com/docaohieu2808/job-radar) | MIT | **REFERENCE** (personal VN radar; not our product) |
| ATS Jobs Scraper | [kalil0321/ats-scrapers](https://github.com/kalil0321/ats-scrapers) (PyPI `ats-scrapers` MIT) | MIT | **EXTRACT** → likely **ADOPT** after smoke test for public ATS APIs |
| Careercrate | careercrate.io (commercial SaaS) | N/A | **REJECT** (not open source) |
| JobScrap | [speedyapply/JobSpy](https://github.com/speedyapply/JobSpy) (fork agromanon/job-scraper) | MIT | **REJECT** for LinkedIn/Indeed production use (ToS risk); **REFERENCE** only |
| ATS Job Boards Directory | Not a single verified OSS “system” in shortlist | — | **REFERENCE** when we maintain our own source registry |

**Also noted (not on original shortlist, better fit):**

| Repo | Why | Decision |
| --- | --- | --- |
| [andrewcrenshaw/strata-harvest](https://github.com/andrewcrenshaw/strata-harvest) | MIT Python ATS detect/parse | **REFERENCE** / candidate EXTRACT |
| [ever-co/ever-jobs](https://github.com/ever-co/ever-jobs) | MIT NestJS multi-source | **REFERENCE** (wrong runtime for our Python workers) |
| [hieu-isods/Crawl-Jobs](https://github.com/hieu-isods/Crawl-Jobs) | Blueprint link; GitHub 404 / unresolvable | **REJECT** until URL verified |

## Per-repo notes

### FreeHire — REFERENCE

- Active, MIT, Go + Postgres + Meilisearch; excellent source-adapter pattern and dedupe story.
- Hosted API: non-commercial free; product use needs paid API plan (pricing on freehire.me).
- **Do not** vendor as our backend (stack mismatch). Study board catalog + normalize/dedupe ideas.

### Job Forager — REJECT

- Could not verify an official repository matching the shortlist name with confidence.
- Do not copy unidentified code.

### Job Radar — REFERENCE

- MIT personal DevOps radar for HCMC; includes LinkedIn guest scraping.
- Useful for trust-signal ideas; not a foundation to fork.

### ats-scrapers (ATS Jobs Scraper mapping) — EXTRACT → ADOPT candidate

- MIT, Python, public ATS board APIs (Greenhouse, Lever, Ashby, Workday, …), unified Job model.
- Actively pushed; PyPI package `ats-scrapers` 0.4.0 MIT.
- Prefer **public ATS JSON APIs** over HTML board scrapers.
- Phase 1: implement Greenhouse ourselves from public API + fixtures; smoke-test `ats-scrapers` before adding as dependency.

### Careercrate — REJECT

- Commercial AI career product; no open ingestion codebase to adopt.

### JobSpy / JobScrap — REJECT (commercial LinkedIn/Indeed)

- MIT code license ≠ permission to scrape LinkedIn/Indeed for a commercial marketplace.
- LinkedIn Jobs ToS prohibit unauthorized automated extraction.
- May study non-restricted sources later; **not** for MVP ingestion.

### Crawl-Jobs (hieu-isods) — REJECT pending URL

- Blueprint URL unresolved (`Not Found` via GitHub API). Re-open if a canonical repo appears with a clear license.

## Legal / ops rules for HireAsian connectors

1. Prefer **company ATS public board APIs** and **employer-submitted** jobs.
2. No LinkedIn/Indeed/Glassdoor scraping in production without written legal clearance.
3. Respect robots.txt / rate limits; identify User-Agent; bounded concurrency.
4. Store `source`, `external_id`, `apply_url`, `fetched_at`, raw payload separately from normalized fields.
5. Deduplicate on stable key: `(source, external_id)` primary; secondary content hash on title+company+location.

## Phase 1 engineering consequence

Build `services/ingestion` + API job tables with:

1. Canonical schema + Alembic.
2. Source registry (seed Asia-relevant Greenhouse boards).
3. Greenhouse HTTP connector (owned code).
4. Upsert + list API for Discover seed data.
5. Optional later: `uv add ats-scrapers` after a green smoke test against Greenhouse/Ashby.
