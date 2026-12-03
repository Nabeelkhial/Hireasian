# Open-source job ingestion research

**Phase:** 2  
**Date:** 2026-12-02  
**Status:** Complete — recommendation locked for Phase 3+  
**Related:** `docs/architecture/EXISTING_SYSTEM_AUDIT.md`, `docs/architecture/oss-job-ingestion-audit.md` (earlier shortlist; superseded for the five repos below)

This document evaluates the five repositories named in the marketplace mission. It does **not** authorize cloning entire repos into HireAsian. Decisions are ADOPT / EXTRACT / REFERENCE / REJECT.

---

## 1. Executive recommendation

| Role | Choice | Rationale |
| --- | --- | --- |
| **Primary ATS adapter library** | **ADOPT** [kalil0321/ats-scrapers](https://github.com/kalil0321/ats-scrapers) via PyPI `ats-scrapers[scrapers]` | MIT, actively maintained (last push 2026-12-01), broad ATS coverage, unified `Job` model, retries built into fetchers, company/URL resolution, CC0 hosted dataset for bootstrapping |
| **Ingestion architecture reference** | **REFERENCE** [bracketouverte/job-crawler](https://github.com/bracketouverte/job-crawler) | Strong ops patterns (per-provider concurrency, quarantine of dead boards, retries, scheduled crawl, sync reports). **No SPDX license** → do not copy code |
| **Discovery / aggregation reference** | **REFERENCE** [nipunsomani/job-forager](https://github.com/nipunsomani/job-forager) | Useful source inventory and incremental SQLite ideas. **No license** → do not copy code. Reject LinkedIn/Indeed/Glassdoor paths |
| **Workday + Gulf seed ideas** | **REFERENCE** [GetAnything-1/ats-jobs-scraper](https://github.com/GetAnything-1/ats-jobs-scraper) | MIT, thin Apify actor; excellent Workday pagination traps and curated Gulf ATS examples. Prefer `ats-scrapers` for production adapters |
| **ETL / company-list caution** | **REFERENCE (code) / REJECT (commercial datasets)** [Feashliaa → Riley-Dorrington/job-board-aggregator](https://github.com/Riley-Dorrington/job-board-aggregator) | MIT pipeline patterns; **company datasets are CC BY-NC 4.0** — not usable for HireAsian commercial marketplace without permission |

**HireAsian ownership (unchanged):**

1. Keep and extend `services/ingestion` (normalize → upsert → Postgres → Typesense).
2. Own the **company board registry** in Postgres (do not treat any ATS as a global employer index).
3. Map third-party `Job` records into HireAsian’s canonical model; **never fabricate** missing fields.
4. Prefer public ATS board APIs and employer-registered boards over HTML scraping.
5. Do **not** scrape LinkedIn, Indeed, or Glassdoor for production.

---

## 2. Comparison matrix

| Criterion | ats-scrapers | job-crawler | job-forager | ats-jobs-scraper | job-board-aggregator |
| --- | --- | --- | --- | --- | --- |
| **GitHub** | kalil0321/ats-scrapers | bracketouverte/job-crawler | nipunsomani/job-forager | GetAnything-1/ats-jobs-scraper | Feashliaa/job-board-aggregator → **Riley-Dorrington/job-board-aggregator** |
| **Stars / forks** (2026-12-02) | ~220 / 57 | ~18 / 9 | ~3 / 4 | 0 / 0 | ~188 / 41 |
| **Last push** | **2026-12-01** (active) | 2026-06-06 | 2026-05-13 | 2026-07-10 (one-shot) | 2026-11-30 |
| **Language** | Python ≥3.11 | TS crawler + Python matcher | Python ≥3.10 | Python 3.12 (Apify) | Python 3.12 + vanilla JS |
| **Code license** | **MIT** | **None published** | **None published** | **MIT** | **MIT** |
| **Data license** | Hosted snapshot **CC0 1.0** | N/A (local SQLite) | Uses third-party company lists | N/A | Company lists **CC BY-NC 4.0** |
| **Commercial code use** | Yes (MIT) | **Blocked** until license clarified | **Blocked** until license clarified | Yes (MIT) | Yes for **code**; **not** for NC datasets |
| **PyPI / package** | `ats-scrapers` 0.4.0 | Docker Compose only | Local CLI | Apify Actor | Scripts only |
| **Greenhouse** | Yes | Yes | Yes | Yes | Yes |
| **Lever** | Yes | Yes | Yes | Yes | Yes |
| **Ashby** | Yes | Yes | Yes | Partial (titles/locs) | Yes |
| **Workday** | Yes | Yes | Yes | Yes (documented traps) | Yes |
| **SmartRecruiters** | Yes | Yes | Yes | Yes | — |
| **iCIMS** | Yes | — | — | — | Yes |
| **BambooHR** | Yes | Yes | — | — | Yes |
| **Workable** | Yes | Yes | — | — | Yes (XML feed) |
| **Jobvite** | Yes | — | — | — | — |
| **RemoteOK / Remotive / RSS** | Remote OK + other boards | — | Remotive, RemoteOK, WWR RSS, … | — | — |
| **Company discovery** | `find_company`, URL resolve, `ats-companies/` | Source JSON dirs | Pulls lists from aggregator + stapply | Curated Gulf seed list | Common Crawl harvester (~95k IDs) |
| **Pagination** | Per-scraper | Yes | Claims full board pagination | Documented (esp. Workday ≤20) | Per-platform workers |
| **Concurrency** | Async `afetch` | Global + per-provider caps | ThreadPoolExecutor | Apify run | Tuned workers per ATS |
| **Retry / backoff** | Via `make_fetcher()` | `--retries`, timeout | Limited | Manual lessons in README | Platform-tuned |
| **Dedup** | `global_id` / URL (dataset) | Catalog DB | Canonical `JobRecord` | Per-run | `merge_data.py` + age prune |
| **Expiry** | Dataset history / hosted API (paid planned) | Exclude 404/410 sources | URL 404 checks; SQLite since-last | — | Prune >30 days |
| **Normalization** | Unified Pydantic `Job` (~41 fields) | Structured parser | `JobRecord` | Flat JSON | Flat scrape rows |
| **Tests** | pytest + ruff (upstream) | Module docs | unittest | Minimal | Pipeline scripts |
| **Ops deploy** | Library / optional cloud browser keys | Docker Compose + scheduler | GitHub Actions artifacts | Apify | GitHub Actions + Pages |
| **Security / ToS risk** | Public ATS APIs; optional paid browser | Public ATS APIs | Includes JobSpy LinkedIn/Indeed/Glassdoor | Public ATS APIs | Public ATS APIs; rate limits |
| **Fit for HireAsian** | **Primary ADOPT** | Architecture REFERENCE only | Discovery REFERENCE only | Lessons REFERENCE | Ops REFERENCE; NC data REJECT |
| **Decision** | **ADOPT (dependency)** | **REFERENCE** | **REFERENCE (patterns) / REJECT (code + JobSpy)** | **REFERENCE** | **REFERENCE (ETL) / REJECT (NC lists)** |

---

## 3. Per-repository analysis

### 3.1 kalil0321/ats-scrapers — PRIMARY ADOPT

**What it is:** MIT Python library (Stapply) that scrapes public ATS boards and job sources into one `Job` model, plus a free CC0 Parquet/CSV snapshot and company directories.

**Maintenance:** Very active (commits through 2026-12-01). PyPI `ats-scrapers` 0.4.0 (2026-11-19). ~220 stars.

**License compatibility:**

| Asset | License | Commercial marketplace OK? |
| --- | --- | --- |
| Library code | MIT | Yes — retain copyright notice |
| Daily snapshot (`data.stapply.ai`) | CC0 1.0 | Yes — job text remains employer IP; attribution appreciated |
| Paid Stapply API (waitlist) | Separate terms | Only if HireAsian explicitly purchases later |

**Capabilities aligned to HireAsian needs:**

- ATS: Greenhouse, Lever, Ashby, Workday, SmartRecruiters, iCIMS, BambooHR, Workable, Jobvite, plus many others.
- Job boards / public sources: Remote OK, We Work Remotely, regional PES feeds, etc.
- `get_scraper_for_url` / `find_company` → careers URL and slug discovery.
- Async-first fetch with retries/backoff via shared HTTP fetcher.
- Provider extras preserved in `raw` — matches “do not fabricate; keep source metadata.”

**Operational notes:**

- Prefer `pip install "ats-scrapers[scrapers]"` over vendoring the monorepo.
- Optional `cloud-browser` extras need third-party API keys (Browserbase, etc.) — **do not purchase without approval**.
- Pin a version; run smoke tests against Greenhouse/Lever/Ashby before expanding registry.
- Map `Job` → HireAsian `NormalizedJob` / DB columns; extend schema for fields we already plan (first_seen, last_seen, company_id, etc.).

**Security:** Prefer public JSON/GraphQL board endpoints. Rate-limit per provider in HireAsian workers. Identify User-Agent as HireAsian.

**Verdict:** **ADOPT as the ATS adapter dependency.** Keep HireAsian normalize/upsert/registry/Typesense ownership.

---

### 3.2 bracketouverte/job-crawler — ARCHITECTURE REFERENCE

**What it is:** Dockerized stack: TypeScript crawler → SQLite catalog → Python JD parser/matcher → local viewer. Providers include Greenhouse, Lever, Ashby, BambooHR, Teamtailor, Workday, Workable, SmartRecruiters.

**Maintenance:** Last push 2026-06-06; modest activity.

**License:** GitHub `license: null`. No LICENSE file via API. **Default copyright — cannot commercially copy or redistribute code.**

**Reusable ideas (reimplement under HireAsian license):**

- Per-provider concurrency caps (`ashby=1,workday=4,...`).
- Source quarantine JSONL for permanent 404/410 boards.
- Crawl report JSON (counts, failures, duration).
- Scheduler that skips if last run was too recent.
- Catalog DB + JSONL snapshot for audit.

**Do not:** Copy TypeScript/Python sources, Docker images as-is into production, or depend on NVIDIA NIM matcher stack.

**Verdict:** **REFERENCE only.** Encode equivalent patterns in HireAsian’s Python outbox/Temporal workers.

---

### 3.3 nipunsomani/job-forager — DISCOVERY REFERENCE

**What it is:** Python CLI aggregating ~18 sources (Remotive, RemoteOK, Greenhouse board lists, Lever, Ashby, SmartRecruiters, Workday, RSS, plus JobSpy for LinkedIn/Indeed/Glassdoor). Stdlib-heavy for most sources; SQLite incremental discovery; GitHub Actions daily hunt.

**Maintenance:** Last push 2026-05-13; low stars.

**License:** No GitHub license; `pyproject.toml` has no `license` field. **Treat as all-rights-reserved — do not copy.**

**Useful references:**

- Explicit source table and board-count claims (validate independently before trusting numbers).
- Incremental `--since-last-run` pattern for sync history.
- Profile-based filtering concepts (map to HireAsian candidate preferences, not their TOML).

**Reject for production:**

- LinkedIn / Indeed / Glassdoor via `python-jobspy` (ToS / legal risk).
- Blind reuse of company lists sourced from CC BY-NC aggregator data.
- Vendoring the CLI as HireAsian’s ingestion service.

**Earlier audit note:** `docs/architecture/oss-job-ingestion-audit.md` previously marked “Job Forager” as unidentified. This Phase 2 pass **verified** [nipunsomani/job-forager](https://github.com/nipunsomani/job-forager) as the matching project; decision upgrades from REJECT(unidentified) to **REFERENCE patterns / REJECT code + JobSpy**.

**Verdict:** **REFERENCE** for public-board inventory and incremental sync UX; **REJECT** code adoption and aggregator scraping.

---

### 3.4 GetAnything-1/ats-jobs-scraper — TACTICAL REFERENCE

**What it is:** Small MIT Apify Actor wrapping public Greenhouse, Lever, Ashby, SmartRecruiters, and Workday endpoints. Includes curated Gulf (UAE/SA) employer seeds and sharp operational notes.

**Maintenance:** Single push day (2026-07-10); 0 stars. Thin wrapper, not a long-term upstream.

**License:** MIT — commercial OK for code, but **prefer not to take Apify as a hard dependency** without approval (Apify platform costs).

**High-value lessons to encode in HireAsian adapters:**

1. Workday `limit` > 20 returns empty array (looks like EOF).
2. Workday throttles fast paging — pause + retry or silently under-fetch.
3. Workday URL parts (tenant, `wdN`, site name) are not guessable — store full careers URL in registry.
4. Title-based seniority heuristics are error-prone (`coo` ⊂ Coordinator); prefer source fields / careful NLP.
5. Many large Gulf employers use Taleo/Oracle/Phenom without public APIs — need alternate sources or employer posts.
6. Curated board seeds (Careem, Tamara, Lean Tech, etc.) are useful **ideas** for Asia/MENA registry — re-verify live before registering.

**Verdict:** **REFERENCE.** Implement Workday carefully inside HireAsian (via `ats-scrapers` or a thin owned adapter). Use Gulf seed companies as a manual registry import checklist, not as copied Apify code.

---

### 3.5 Feashliaa/job-board-aggregator → Riley-Dorrington/job-board-aggregator

**What it is:** Multithreaded Python ETL scraping Greenhouse, Lever, Ashby, BambooHR, iCIMS, Paylocity, Workday, Join, Workable XML; daily GitHub Actions; client-side search UI; ~1M jobs marketing claim.

**Maintenance:** Active (push 2026-11-30). Formerly/also referenced as Feashliaa; canonical repo is Riley-Dorrington.

**License split (critical):**

| Asset | License | HireAsian commercial use |
| --- | --- | --- |
| Application / scraper **code** | MIT | Allowed with attribution |
| Curated company datasets in `data/` | **CC BY-NC 4.0** | **Not allowed** without written permission |

**Reusable ideas:**

- Per-ATS worker counts tuned to rate limits.
- Workable hourly public XML feed (single download for many customers).
- Merge + stale prune pipeline (adapt to HireAsian expiry rules — do not expire solely on 30-day age if still active on ATS).
- Trend / daily metrics logging.

**Reject:**

- Importing their company JSON lists into production registry (NC).
- Running their GitHub Actions as HireAsian’s production ingestion (wrong ownership, force-push data repo pattern, no HireAsian auth/ops).

**Company discovery alternative:** Build HireAsian registry from (1) admin/manual entry, (2) employer self-serve, (3) `ats-scrapers` company directory / CC0 dataset metadata, (4) licensed discovery later.

**Verdict:** **REFERENCE** ETL/ops; **REJECT** NC company datasets for commercial use.

---

## 4. Public job boards & feed terms (initial integrations)

| Source | Access | Commercial notes | Phase plan |
| --- | --- | --- | --- |
| **RemoteOK** | `https://remoteok.com/api` | Attribution + **dofollow** link to original job URL required; ~100 newest jobs, no pagination — must poll & store | Adapter OK if UI preserves attribution |
| **Remotive** | Public API/RSS with strict attribution; site ToS restrict scraping/commercial DB building; “do not submit to third-party job sites” | **Legal review / written permission** before production ingest | Hold behind feature flag until approved |
| **We Work Remotely / other RSS** | Per-feed terms | Case-by-case; prefer RSS with clear reuse rights | Evaluate per feed |
| **ats-scrapers dataset (CC0)** | Parquet/CSV snapshot | Bootstrap / offline research OK; still attribute apply URLs to employers; refresh via live scrapers for production freshness | Optional bootstrap, not sole production path |
| **Employer ATS boards** | Public board APIs | Preferred path; respect rate limits | Primary |

---

## 5. Mapping to HireAsian architecture

### 5.1 What already exists

- `services/ingestion/hireasian_ingestion/greenhouse.py` — public Greenhouse board fetch.
- `normalize.py` / `upsert.py` — content hash, source+external_id upsert.
- CLI ingestion path; Postgres jobs; Typesense index path (see Phase 1 audit).

### 5.2 Target adapter boundary

```
CompanyRegistry (Postgres)
    → SourceAdapter.fetch(board)   # ats-scrapers OR owned thin HTTP
    → normalize_to_hireasian()     # owned; nulls stay null
    → dedupe + upsert              # owned; idempotent
    → expiry / last_seen           # owned worker
    → Typesense reindex            # existing
    → metrics + admin dashboard    # Phase 5–8
```

### 5.3 Strongest reusable components (extract list)

| Component | Source | How to use |
| --- | --- | --- |
| Scraper registry + URL resolve | ats-scrapers | Dependency call, wrap in HireAsian adapter interface |
| Unified Job fields | ats-scrapers JOB_SCHEMA | Align HireAsian canonical columns; extend with first_seen/last_seen/company_id |
| Company find / ATS inventories | ats-scrapers (MIT/CC0) | Seed **candidates** for admin verification — not auto-trust |
| Per-provider concurrency + quarantine | job-crawler (ideas) | Reimplement in workers |
| Workday pagination rules | ats-jobs-scraper README | Encode in Workday adapter tests |
| Gulf / MENA board checklist | ats-jobs-scraper examples | Manual registry CSV after live verify |
| Rate-limit worker tuning | job-board-aggregator README | Config defaults only |
| Incremental sync UX | job-forager ideas | Sync history tables + `--since` semantics |

### 5.4 Explicit non-goals

- Do not clone any of the five repos into `services/`.
- Do not deploy Apify / NVIDIA NIM / their Docker stacks as HireAsian production.
- Do not ingest LinkedIn/Indeed/Glassdoor.
- Do not ship Remotive jobs until terms cleared.
- Do not import CC BY-NC company lists.

---

## 6. License compatibility summary

| Repo | Code | Data | HireAsian action |
| --- | --- | --- | --- |
| ats-scrapers | MIT | Snapshot CC0 | **Use library**; optional CC0 bootstrap |
| job-crawler | Unlicensed | Local | Ideas only; request license if wanting code |
| job-forager | Unlicensed | Mixed third-party | Ideas only |
| ats-jobs-scraper | MIT | N/A | Read lessons; avoid Apify lock-in |
| job-board-aggregator | MIT | **CC BY-NC company lists** | Code patterns OK; **no commercial dataset import** |

---

## 7. Security & compliance checklist for Phase 3

1. User-Agent: `HireAsianIngestion/<version> (+contact)`.
2. Per-provider rate limits and circuit breakers; one provider failure must not stop others.
3. Store raw payload separately; sanitize HTML before search index.
4. Dedup keys: `(provider, external_id)` primary; canonical URL; soft key employer+title+location; avoid over-merge.
5. Expiry: require consecutive miss threshold; never expire solely because one sync failed.
6. Log sync metrics for admin dashboard (companies, jobs inserted/updated/expired, errors, duration).
7. Legal hold flags for Remotive and any feed with ambiguous commercial terms.

---

## 8. Final technical recommendation (Phase 3 kickoff)

1. **Add** optional dependency `ats-scrapers[scrapers]` behind a feature flag / extra in `services/ingestion`.
2. **Define** HireAsian `SourceAdapter` protocol: `fetch_board(company_board) -> Iterable[NormalizedJob]`.
3. **Implement** adapters in order: Greenhouse (existing, wrap), Lever, Ashby, SmartRecruiters, Workable, BambooHR, Workday, iCIMS, Jobvite — prefer calling ats-scrapers where coverage is solid; keep Greenhouse native path until parity proven.
4. **Build** `company_boards` registry table + admin import CLI (manual CSV first).
5. **Add** RemoteOK adapter with mandatory attribution fields in job metadata for UI.
6. **Reimplement** job-crawler-style quarantine, retries, and sync reports inside existing worker architecture (outbox / Temporal if enabled).
7. **Do not** integrate job-forager or job-board-aggregator as packages.
8. **Smoke-test** each provider with fixtures + one live board before enabling scheduled sync.

**Success metric for Phase 3:** Multiple real ATS boards registered; jobs upserted idempotently; provider failure isolation proven in tests; no unlicensed code or NC datasets in the tree.

---

## 9. Evidence sources

- GitHub API + READMEs fetched 2026-12-02 for all five repositories.
- PyPI / LICENSE for ats-scrapers (MIT); dataset CC0 statement in upstream README.
- RemoteOK / Remotive public API terms pages.
- HireAsian `services/ingestion/*` and prior `docs/architecture/oss-job-ingestion-audit.md`.

---

## 10. Phase 2 checkpoint

| Item | Status |
| --- | --- |
| Comparison matrix | Done |
| License assessment | Done |
| Strongest components selected | Done |
| Integration approach (dependency vs clone) | **Dependency + owned pipeline** |
| Blockers for Phase 3 | Remotive legal clearance; no purchase of Apify/Browserbase without approval; Workday board URLs must be complete |

**Next:** Phase 3 — working source adapters + company registry (implementation).
