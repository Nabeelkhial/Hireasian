# Global jobs + swipe-to-apply at scale — design

**Date:** 2026-12-05
**Status:** Draft for review
**Builds on:** `2026-12-01-hireasian-mvp-design.md`, existing `services/ingestion`, `services/api/app/modules/autonomous_apply`, `apps/mobile` Discover deck.

---

## 1. Intent

HireAsian should compete with Rezi, LoopCV, JobCopilot, Tsenta, Sorce and LazyApply. The angle:

- **More jobs, worldwide**: store every job we can legally collect, refreshed every 15 minutes.
- **Swipe right = applied**: a right swipe on the Discover deck sends a real application, with as little human work as possible.
- **Lowest cost per application**: use plain code wherever it works, and Qwen only where language is needed.
- **Scale**: millions of users swiping at the same time, with applications in very high volume.

Success is measured as **confirmed applications per paying user per day, at the lowest cost per confirmed application**. Swipes and jobs stored only matter if they lead there.

## 2. Goals

1. Ingest and store jobs from every legal public source we can find. Refresh active boards every 15 minutes.
2. Every right swipe ends in a submitted application: either submitted automatically, or prepared and handed to the user to submit with one tap.
3. A job is marked **Applied** only once the employer's system confirms it. This is the existing rule and it stays.
4. Handle about 1M people swiping at once and about 10M applications a day (see §6), with a clear path beyond that.
5. Keep per-application cost low enough that the plan prices (10 or 50 auto-applies a day, from `billing/plans.py`) are profitable.

## 3. Non-goals

- Scraping LinkedIn, Indeed, Glassdoor, or any site whose terms of service forbid automated access.
- Automating applications on LinkedIn Easy Apply or Indeed Apply. Those jobs go to the hand-off queue.
- A Chrome extension (LazyApply's model). It may come later; it isn't in this design.
- Employer-side changes, beyond honouring their rate limits.

## 4. Anti-goals (failure even if it technically works)

- **Getting around CAPTCHAs, bot detection or login walls.** We never solve, farm out or bypass a CAPTCHA. A job behind one is handed off to the user.
- **Spamming employers.** A flood of applications to one company or one hiring system gets our servers blocked for every user, and hurts candidates' reputations.
- **Saying "Applied" when it wasn't.** No simulated success, anywhere. This matches the existing email and AI "blocked, not faked" rule.
- **Storing users' passwords for other sites** in plain text, or anywhere outside the encrypted vault.
- **Leaking one user's data into another user's application.**

## 5. Constraints

- **Stack stays as it is:** FastAPI, Postgres, Redis, Typesense, Temporal (already wired as an option), Expo app, Next.js web.
- **AI goes through the existing `ai_gateway` / `llm/provider.py`**, which already speaks the OpenAI request format. Qwen plugs in through `AI_BASE_URL`, `AI_PROVIDER_API_KEY` and the model name.
  - "Qwen 4" must be checked for availability and price before we commit. The current public release may be Qwen 3.
- **Consent rules in `AutonomousApplyConsent` stay in force:** per-user daily and monthly limits, `browser_automation_authorized`, `answer_generation_authorized`, permitted job categories and locations, and the audit trail.
- **Job board systems rate-limit us.** Greenhouse and Lever public APIs throttle heavy polling. Their apply APIs need the employer's own key, so we can't use them.
- **Personal data is regulated** (GDPR, PDPA, and so on). Exports and deletion already exist and must also cover the new data stores.

## 6. Load model (assumptions, to be checked in a pilot)

| Input | Assumption |
|---|---|
| People swiping at once | 1,000,000 |
| Swipe rate | 1 every 4 s per active user → **~250k swipes/s** |
| Cards per deck download | 30 → **~8k deck requests/s** |
| Paying users | 1,000,000, about 10 auto-applies/day each → **~10M applications/day**, ~115/s on average, ~4× that at peak |
| Browser time per application | ~60 s → **~7k browser sessions running at once** on average |
| Memory per session | ~100 MB as a lightweight session inside a shared browser, vs ~400 MB for a whole browser per user |
| Qwen use | 0–3 calls per application. Billions of tokens a day at full scale. |
| Jobs stored | Tens of millions of active jobs. The refresh load depends on how many boards we track, not on user count. |

**What this means for the design:**

- Swipes can't go straight into Postgres one row at a time.
- Applications are processed from a queue around the clock (the user sees "applied within hours"), so we pay for the average load, not the peak.
- The browser pool is the main cost.

### 6.1 Cost per user (estimate, to be replaced by pilot data)

**Basis:**
- A paying user on the 10/day plan who uses their full quota: 300 applications a month.
- Browser time: 60 s at about 0.5 vCPU per application, plus 3× overhead for idle capacity and retries. vCPU priced at about $0.01 per hour.
- Qwen: Flash-class model at about $0.15 input / $0.47 output per 1M tokens (3.8-Flash, international, third-party sources Dec 2026). Max-class only for cover letters.

| Item | Per paying user / month |
|---|---|
| Browser compute | $0.05–0.15 |
| Qwen (Flash only → with Max cover letters on 30%) | $0.10–0.90 |
| Shared API, Postgres, Redis, Typesense, stream (at about 1M users) | $0.03–0.10 |
| Job collection (fixed cost, spread over users) | under $0.01 |
| Proof screenshots (90-day retention) | under $0.01 |
| Email and push | $0.01–0.03 |
| **Total, 10/day plan** | **about $0.25–1.20** |
| **Total, 50/day Diamond plan** | **about $1–5** |
| Free user (swipe only) | about $0.03–0.10 |

**Not included:**
- App store commission (15–30% of revenue), which is likely larger than all the infrastructure costs.
- Licensed job feed contracts.
- Support, legal review and staff.

**Fixed minimum before scale:** a small production stack costs a few hundred dollars a month. Cost per user is much higher below about 10k users.

## 7. Approaches considered

| Approach | What it is | Trade-off | Verdict |
|---|---|---|---|
| A. Browsers on our servers only | Our servers fill and submit every form | Fully hands-off, but costs money per application and gets blocked by CAPTCHAs and logins | Partly adopted |
| B. Chrome extension | Runs in the user's own browser | Almost free for us, but needs the user's computer on and doesn't fit a mobile-first app | Rejected for now |
| **C. Mix (chosen)** | Our servers auto-submit standard application forms; everything else goes to a pre-filled "Finish these" queue in the app | Lowest cost per confirmed application, never bypasses bot protection, works from the swipe deck | **Chosen** |

**Per-user dedicated VPS.** The user asked for one VPS per paid account. My call is a shared browser pool where each user gets an isolated browser session, keeps the same proxy IP for the length of a session, and has their data stored encrypted. A dedicated VPS costs roughly $4–6 per user per month, and a fixed IP per user can't be bought at a million users. A dedicated VPS can be sold later as a premium tier, on the same worker code.

## 8. Architecture

Five layers, top to bottom:

1. **Edge:** CDN plus a load balancer, in several regions.
2. **API:** a stateless, autoscaled FastAPI fleet, plus a **deck service** that serves ready-made swipe decks from Redis.
3. **Event stream:** swipes and apply requests. Redis Streams first, Kafka or Redpanda once one Redis cluster isn't enough.
4. **Workers:**
   - **Swipe sink:** writes swipes to Postgres in batches.
   - **Apply flow:** Temporal workflows, one per application.
   - **Browser pool:** headless Chromium, autoscaled on how long the queue is.
   - **Collectors:** pull jobs from the sources.
   - **Qwen:** hosted API first, then our own GPU servers.
5. **Data:**
   - **Postgres:** a primary database plus read replicas, behind PgBouncer. Later split across several servers by user.
   - **Redis cluster:** decks, already-seen sets, rate limits, locks.
   - **Typesense cluster:** job search.
   - **S3-compatible object storage:** résumés, and screenshots taken as proof of submission.
   - **Encrypted vault:** personal data, with one encryption key per user.

### 8.1 Job collection

Today's pipeline (`services/ingestion`: Greenhouse, Lever, Ashby, SmartRecruiters, RemoteOK adapters, then normalize, dedupe, geo and quality) stays at the centre. New pieces:

- **Seed registry (done 2026-12-07).** 48,768 employer boards across 23 hiring systems, imported from the career-ops employer registry (CC BY 4.0). They live in `services/ingestion/data/career_ops_registry/` and are loaded with `import-registry`. 16,699 boards on Greenhouse, Lever, Ashby and SmartRecruiters are schedulable now. The rest wait for their adapters to be rewritten in Python from career-ops `providers/` (MIT).
- **Board finder.** Finds new company boards by looking for the address patterns each hiring system uses (for example `boards.greenhouse.io/{slug}`, `jobs.lever.co/{slug}`, `jobs.ashbyhq.com/{slug}`) in public web data and company sitemaps. New boards are saved as `CompanyBoard` rows.
- **More sources:**
  - Hiring systems with public job feeds: Workable, Personio, Recruitee, Teamtailor, SmartRecruiters (already supported), and Workday's public job pages.
  - Licensed job feeds: Adzuna, Jooble, Careerjet. Each one needs a contract.
  - Each source gets a licence entry in `docs/research/RESUME_TAXONOMY_LICENSING_REGISTER.md` or a sibling file.
- **Refresh tiers.** The existing scheduler already gives each board its own refresh interval (`sync_interval_seconds`, minimum 300 s).
  - **Hot boards: every 15 min.** A board is hot if it matches active users' preferences or posted in the last 7 days.
  - **Warm boards: hourly.**
  - **Long tail: every 6–24 h.**
  - A tier job re-sorts boards hourly.
- **Download only what changed.** Use ETag / If-Modified-Since where the source supports it. Otherwise compare a hash of the response with the last one, and skip the cleanup step when nothing changed.
- **Closed jobs.** A job missing from 2 refreshes in a row is marked inactive. It's dropped from decks right away and kept in the database so Applications history still works.
- **Collectors run as their own processes,** separate from the API, so more of them can be added as needed. Their concurrency setting (`INGESTION_BOARD_CONCURRENCY`, currently capped at 16) is per process.

### 8.2 Swipe and deck path

- **The deck is built ahead of time.** A background job builds each user's next ~200 matching jobs:
  1. Typesense narrows down jobs by the user's filters.
  2. The existing `matching/engine.py` scores them.
  3. The result is stored as a Redis list, `deck:{user}`.
  4. The deck is rebuilt when it drops below 50 cards, when the user's profile changes, or when new jobs arrive that match their preferences.
- **Already-seen jobs** are kept in a Redis set per user (or a Bloom filter at scale). This replaces `_exclude_ids`, which loads the user's whole swipe history on every request.
- `GET /jobs/deck` returns 30 cards at a time.
- **`POST /swipes`** checks the user, puts the swipe on the event stream, adds the job to the user's seen set and returns right away. The swipe sink writes swipes to Postgres in batches.
  - It stays safe to repeat: (user, job) is unique, as it is today.
- **A right swipe** with auto-apply consent and plan quota left also puts an `apply.requested` event on the stream.

### 8.3 Apply engine

**Router.** Extends the adapter `Capability` model that already exists. For each job it picks one path:

1. **auto:** a standard public application form (Greenhouse, Lever, Ashby, SmartRecruiters and Workable hosted forms).
2. **account:** Workday, iCIMS, Taleo and other systems that need an account per employer. These go to hand-off at launch and are automated one system at a time later, ordered by volume.
3. **handoff:** a CAPTCHA was seen, the job is on LinkedIn or Indeed, the form is unknown, or a required field can't be answered from the user's data.

**Workflow** (one Temporal workflow per application):

1. **Check quotas:**
   - the user's daily and monthly limits, from both consent and plan;
   - limits per employer and per hiring system (§8.4);
   - no repeat application. The key for that is (user, job), plus (user, company, normalized title) within 30 days.
2. **Build the answers:**
   - Profile facts and the user's saved screening answers go in first, with no AI.
   - Qwen is called only for free-text fields, cover letters and questions it hasn't seen. Its answers are cached per (user, normalized question).
   - **Résumé attached:** the user's approved tailored version for that job if one exists, otherwise their default résumé. No automatic tailoring per job in phase 1. *(Builder-check call.)*
3. **Submit:**
   - A browser worker opens the form in a fresh isolated browser session, fills it and submits.
   - It takes a screenshot as proof and saves it to S3.
4. **Confirm:**
   - The employer's system showing its own success page (detected by a per-system success signature) counts as confirmation. Its screenshot is the proof.
   - A confirmation email (the existing `/webhooks/email/application-confirmed` route) is an extra signal, not required.
   - Forms use the **user's real email address**. No relay inbox in this design.
   - Only then set the application to `Applied`.
   - If the success page wasn't recognised, set `submitted_unconfirmed` and show that to the user.
   - *(Builder-check call.)*
5. **Hand-off on any blocker:** a CAPTCHA, an unexpected login, or a validation error the bot can't fix.
   - The application moves to the "Finish these" queue with the answers already filled in.
   - The user opens the form in the app with prepared answers to copy.
6. **Retries:**
   - Temporary errors (timeouts, 5xx): exponential backoff, up to 3 tries.
   - Permanent errors: straight to hand-off.

**Browser pool:**

- Playwright with Chromium. Each worker runs several browser processes, each holding many isolated sessions. Sessions are never shared between users.
- The pool autoscales on Temporal queue length and the oldest waiting item.
- Traffic leaves through **IP ranges we own or rent from datacenters**, honestly labelled as HireAsian (a clear browser label plus a contact URL). A user keeps the same IP for the whole session. **No residential proxies, and no rotating IPs to look like individual people**: that is bot-detection evasion (§4). Sites that block us send jobs to hand-off. *(Builder-check call.)*

**"Finish these" queue (mobile):**

- A new list in Applications, plus a notification.
- Tapping a job opens the form in the app's browser with the prepared answers ready to copy.
- The user confirms it was submitted. That's the existing `confirmed: true` rule.

### 8.4 Employer protection (throttles)

- **Per employer:** at most N auto-applications per hour and per day across all users. N is to be tuned; start at 20/h and 200/day.
- **Per hiring system:** a cap on requests per second to each one (Greenhouse, Lever, and so on), shared across the whole pool.
- **On 429 or block signals:** the circuit breaker pauses that hiring system or employer and sends its applications to hand-off.
- These limits sit in Redis and are checked before a browser is assigned.
- **When an employer's normal cap is used up:** applications **wait** in order of swipe time (first come, first served) for up to 48 h, then go to hand-off. A circuit-breaker trip goes to hand-off right away. *(Builder-check call.)*

### 8.5 AI (Qwen)

- **One route for every call:** `ai_gateway` → `llm/provider.py`, with the per-plan budgets and usage logging it already has.
- **Ways to cut tokens:**
  - answer cache per user and question;
  - short, fixed prompts;
  - small model for classifying form fields, larger model only for cover letters.
- **Phase 3:** run Qwen ourselves on GPU servers with vLLM once measured tokens/day × the API's price is more than the cost of the GPUs.
- **No AI key or budget left:** the application is handed off. It is never submitted with invented answers.

### 8.6 Data and privacy

- **Vault:** PII and documents encrypted with a per-user key (envelope encryption). Keys come from a KMS or an equivalent key store. Deleting a user destroys their key.
- **Portal accounts** (account path only, phase 2): credentials we generate for each user and portal, stored only in the vault, and only with explicit consent for each account. Never the user's existing passwords.
- **Exports and deletion** (`/auth/me/export`, `/auth/me/delete`) are extended to cover S3, the vault, Redis decks and Temporal history.

## 9. Fixes needed in the current backend

| # | Issue | Status |
|---|---|---|
| 1 | New database engine/pool per request (`app/db.py`) | **Fixed 2026-12-05** (one engine per URL, cached; regression test `tests/test_db_engine.py`) |
| 2 | One uvicorn process per container; all routes block (`Dockerfile`) | Phase 1: multi-worker Gunicorn/Uvicorn, more replicas |
| 3 | Rate limiter keeps counts in process memory (`modules/rate_limit.py`) | Phase 1: move to Redis |
| 4 | Deck scores only the 300 newest jobs (`matching/recommend.py:45`) | Phase 2: deck service |
| 5 | `_exclude_ids` loads the full swipe history on every request | Phase 2: Redis seen-set |
| 6 | Résumés on local disk (`api/v1/resumes.py`); outbox poller can't run in parallel (`outbox_poller.py`) | Phase 1: S3; `FOR UPDATE SKIP LOCKED` |

## 10. Phased rollout

**Phase 1: about 100k users**
- Fixes 2, 3 and 6.
- PgBouncer in front of Postgres; read replicas.
- Board finder, plus Workable and Personio collectors.
- Hot/warm/long-tail refresh tiers with 15-minute hot boards.
- Router, plus the **auto** path for Greenhouse, Lever and Ashby.
- "Finish these" queue.
- Per-employer throttles.
- Qwen through its hosted API.
- **Exit check:** measure confirmed applications per user per day, cost per confirmed application, and hand-off rate, from a pilot.

**Phase 2: about 1M users**
- Event stream, swipe sink, deck service and Redis seen-sets.
- Temporal apply workflows at scale; browser pool autoscaling on queue length.
- Typesense cluster.
- SmartRecruiters and Workable auto paths.
- Account path for the biggest account-based hiring system by volume.
- Multi-region edge.

**Phase 3: 10M users and up**
- Swipes and applications split across several Postgres servers by user (Citus or app-level sharding).
- Kafka or Redpanda.
- Self-hosted Qwen.
- Dedicated-VPS premium tier, if there's demand.

## 11. Left to the builder

- Exact Temporal workflow and activity boundaries, and how the task queues are split.
- Proxy provider selection and session length.
- Redis key schemas and time limits, and Bloom filter sizing.
- How the board finder gets its public web data. Common Crawl and sitemaps are fine; nothing that breaks a site's terms of service.
- Which metrics and alerts to set up. At minimum: queue length, hand-off rate, confirm rate, 429 rate per hiring system, cost per confirmed application.

## 11a. Decisions (2026-12-07)

| Question | Decision |
|---|---|
| Right swipes over quota or without auto-apply consent | Saved to the **"Finish these"** hand-off queue (status `requires_human`, profile snapshot attached). Applies to autonomous-mode candidates. |
| What counts toward quota | **Only confirmed auto-submits** (employer success page). Queued, pending and handed-off applications don't. |
| PII to a hosted Qwen API | **Allowed, any region.** Sensitive questions (visa, disability, race, ...) are still never AI-answered. |
| Launch countries | **Global from day one**, no country gate. Legal review covers all regions (see §12). |

## 11b. Phase 1 build status (2026-12-07)

- Done: 15-min tiered collector; Workday, Personio, Workable collectors; Redis rate limiter and multi-worker API; SKIP LOCKED outbox and apply-queue claims; S3 résumé storage; hand-off on quota/consent; per-employer throttles (20/h, 200/day, 48 h FCFS wait, 429 circuit breaker); `browser_form` auto-submit for public Greenhouse/Lever/Ashby forms (Playwright, gated by `AUTO_SUBMIT_LIVE=1`); Qwen free-text answers cached per (user, normalized question).
- Candidates must authorise the `browser_form` channel in consent; the mobile consent screen sends only `hireasian_inplatform` today.
- Not yet: PgBouncer/read replicas, board finder, Temporal workflows (worker loop drains the DB queue), browser-pool autoscaling, screenshot evidence on S3, pilot metrics.

## 12. Risks

- **Hiring systems may tighten their bot protection.** Then more jobs go to hand-off. Mitigation: the hand-off UX must be fast, and we track hand-off rate as a core metric.
- **Legal and terms-of-service exposure on auto-submission** to employer-hosted forms. Needs a legal review before launch in each region.
- **Load numbers in §6 are assumptions.** The phase 1 pilot must replace them with measured numbers before phase 2 capacity is bought.
