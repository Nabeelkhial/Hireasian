# Loop log

Format: `YYYY-MM-DD HH:MM | domain | what changed | evidence | score a->b`

2026-12-09 | setup | loop prompts written | docs/loop | -
2026-12-09 11:40 | 05 accessibility | button role on all 21 pressables missing it; PressScale defaults to role=button | tsc ok, vitest 160 pass, recount 0 missing | 5->5 (contrast and Dynamic Type still unaudited)
2026-12-09 11:45 | 05 accessibility | contrast test for every token text pair, light and dark (all pass 4.5:1) | packages/tokens vitest 5 pass | 5->6
2026-12-09 11:50 | 08 employer web | tsc ok, 11 lint warnings; dev server start denied -> blocked | next lint output | 5->5
2026-12-09 11:52 | 11 performance | API baseline recorded; cold first /jobs 3.2s found | curl 10x per endpoint | 5->6
2026-12-09 11:58 | 12 observability | unhandled API errors now logged with request id | test_request_error_log.py; API 345 pass | 5->6
2026-12-09 12:05 | 01 lazy-candidate | consent screen now asks and saves work country (none did before) | tsc ok, vitest 160 pass; not seen signed in | 6->6
2026-12-09 12:15 | 09 backend prod | alembic env imports outbox model (autogenerate would have dropped outbox); migrations verified on fresh Postgres 16 | alembic upgrade head ok; alembic check: outbox gone, 14 cosmetic diffs left | 6->6
2026-12-09 12:22 | 10 security | IDOR audit of application routes: all owner-scoped; cross-user 404 test added | test_other_user_cannot_touch_my_application pass | 6->6
2026-12-09 12:32 | 13 tests-ci | Postgres service in CI api job: migrations + 5 concurrency tests that always skipped | local PG16: 5 pass; YAML valid; not run on GitHub yet | 6->6
2026-12-09 12:40 | 05 accessibility | audit: no icon-only button without label; Resume strength card given a short label | tsc ok | 6->6
2026-12-09 15:25 | 11 performance | profiled cold /jobs: 0.46s first, 18ms after; 3.2s was dev --reload, not prod; gap closed, no code change | cProfile in-process | 6->6
2026-12-09 15:35 | 12 observability | app errors carry the server request id; 5xx copy shows a short ref; CORS exposes X-Request-Id | apiErrors.test.ts; mobile 161 pass; API 343 pass | 6->6
2026-12-09 15:45 | 01 lazy-candidate | work-country field prefilled from resume location via /auth/me suggested_country_code | test_suggest_country.py; tsc ok; not seen signed in | 6->6
2026-12-09 16:00 | 09 backend prod | models aligned to migrated schema (6 unique constraints, 3 indexes); alembic check clean; added to CI | alembic check on PG16: no ops; API 344 pass; PG concurrency 5 pass | 6->7
2026-12-09 16:15 | 10 security | analytics scrub on API and mobile now drops PII key parts (candidate_email, access_token, first_name, phone) and email-looking values | test_analytics_scrub.py, analytics.test.ts; API 345, mobile 162 pass | 6->6
2026-12-09 16:25 | 13 tests-ci | CI installs Chromium so the 3 autonomous form-submit tests run; they fail instead of skip under CI | YAML ok; CI=1 without chromium fails as intended; not seen passing with chromium | 6->6
2026-12-09 16:35 | 05 accessibility | audited 19 hard-coded colors: all text pairs pass AA (min 5.3:1); gap closed, no code change | WCAG ratio calc | 6->6
2026-12-09 16:45 | 11 performance | measured key candidate endpoints on Postgres 16: /jobs p95 17.6ms, /auth/me 3.4ms, /applications 5.1ms; next: 50k-job scale | bench via TestClient on PG16 | 6->6
2026-12-09 16:55 | 12 observability | hourly sent-rate check: WARN log line per site under 30% (24h, 10+ finished); ops outcomes returns alerts | test_autonomous_outcomes.py; ran on dev DB (no alerts); API 346 pass | 6->6
2026-12-09 17:05 | 01 lazy-candidate | one-tap filter presets from the resume (Remote, country, top skills); filter chips raised to 44pt | filterQuery.test.ts; tsc ok; mobile 163 pass; not seen signed in | 6->6
2026-12-09 17:15 | 10 security | employer cross-org IDOR test on 9 applicant/job routes, with owner control; no leak | test_phase9_employer.py; API full suite | 6->6
2026-12-09 17:25 | 13 tests-ci | web lint added to CI (0 errors, 11 hook-deps warnings left) | pnpm lint exit 0; YAML ok | 6->6
2026-12-09 17:35 | 05 accessibility | audited job-card labels on Saved, Applications, queue: one short label each incl. company; gap closed, no change | code read of JobListRow + callers | 6->6
2026-12-09 17:45 | 11 performance | 50k-job PG16 benchmark: feed p95 35ms, filters <5ms; SQL keyword fallback 408ms (full scan; Typesense is the prod path) | bench.py MULT=71 | 6->7
2026-12-09 17:55 | 01 lazy-candidate | related jobs only suggest roles open to the candidate's work country (prereq for 'see similar' after an ineligible swipe) | test_jobs_search_filters.py; API full suite | 6->6
2026-12-09 18:05 | 10 security | dependency audit run: 0 high/critical (Python + JS prod); CI audit job made a hard gate; 2 moderate minimatch via Expo build tooling noted | dependency_audit.sh exit 0 | 6->6
2026-12-09 18:15 | 13 tests-ci | web Playwright: no @playwright/test dep and needs a running Next server; marked blocked with domain 08; no change | read apps/web/tests + config | 6->6
2026-12-09 18:25 | 05 accessibility | tab labels 11->12px + 1.2x scale cap in fixed bar; paywall and dashboard sub-12px text raised; no scaling disabled anywhere | tsc ok; mobile 163 pass; not seen at max size | 6->6
2026-12-09 18:35 | 01 lazy-candidate | job detail lists 3 similar roles open to the candidate (app never called /related before) | tsc ok; mobile 163 pass; not seen signed in | 6->6
2026-12-09 18:45 | 10 security | candidate IDOR: test for notifications, chats, screening answers with owner control; resume versions, snapshots, mock sessions, campaigns read and owner-scoped | test_phase22; API full suite | 6->7
2026-12-09 18:55 | 01 lazy-candidate | 'See similar' on the not-open-to-your-country swipe toast opens the job's eligible similar roles (skipped 13 and 05: both wait on the user) | tsc ok; mobile 163 pass; not seen signed in | 6->6
2026-12-09 19:05 | 01 lazy-candidate | found campaigns never run (stored, never read); empty-state copy made honest; build-or-remove needs user | grep: no reader of ApplicationCampaign; tsc ok | 6->6
2026-12-09 19:15 | 04 ux-copy | welcome + onboarding approval claims made true for auto-apply; found 64 em dashes in mobile copy (queued) | tsc ok; mobile 163 pass | 7->7
2026-12-09 19:25 | 07 matching | single-figure salaries (k+, from, hourly) parsed; funding amounts rejected | ingestion 46 pass incl. new test | 7->7
2026-12-09 19:35 | 06 apply | assisted auto-fill re-runs on each new page URL of multi-page forms | tsc ok; not run on a real ATS | 7->7
2026-12-09 19:45 | 03 motion | swipe toast text change fades in instead of snapping | tsc ok; mobile 163 pass; not seen on device | 7->7
2026-12-09 19:55 | 02 visual | dark-mode code audit of Applied, detail, assisted: all themed, no fix needed | grep hex/rgba; not seen on device | 7->7
2026-12-09 20:05 | 09 backend | release blockers cross-checked: email delivery (RB-02/14), payments (RB-04), employer supply (RB-11/12) were untracked, now listed as blocked on user | doc only | 7->7
2026-12-09 20:15 | 11 performance | iOS bundle measured: 6.0 MB hbc; zod (1 MB, from OpenUI) is the biggest avoidable piece | expo export + sourcemap breakdown | 7->7
2026-12-09 20:25 | 10 security | resume upload: bounded read (no 1 GB into RAM) + 30/hour per candidate rate limit | new test; API 353 pass before test add, resume+auth 11 pass | 7->7
2026-12-09 20:35 | 04 ux-copy | em dashes out of 5 screens (15 strings); settings export error stops showing raw e.message | tsc ok; mobile 163 pass | 7->7
2026-12-09 20:45 | 06 apply (assistant) | user asked: Bedrock assistant default model now Claude Haiku 5.5 (us.anthropic.claude-haiku-5-5, OPENUI_BEDROCK_MODEL overrides) | API 354 pass; no live call: no AWS credentials on this machine | 7->7
2026-12-09 20:55 | 07 matching | skill aliases fold duplicates (fixes halved skill coverage for Go/Postgres jobs); +38 skills | API 355, ingestion 46 pass | 7->7
2026-12-09 21:20 | 12 observability / 10 security (AI brief Phase 0-1) | docs/ai audit + cost control; spend guard (AI_ENABLED, global USD caps, candidate limits, circuit breaker) on every model call incl. OpenUI Bedrock; Bedrock Haiku 5.5 as provider | API 360 pass; no live model call (no AWS credentials) | 6->6
2026-12-09 21:45 | 07 matching / AI brief Phase 2 | AI answer cache (candidate-scoped, free hits); offline job-extraction eval (50 synthetic) found + fixed monthly salaries ('SGD 8,000', '$5000-$7000') | eval skills 1.00/1.00, salary 0.88->1.00; API + ingestion pass | 7->7
2026-12-09 22:30 | 06 apply / 10 security (AI brief Phase 2) | offline resume + application-answer evals; parser: headings, MM/YYYY and 'to' dates, employer line, dotted degrees; model never drafts work-auth/salary/DOB/nationality answers | resume roles 0.43->1.00, sensitive stopped 5/15->15/15; API 364 pass | 7->7
2026-12-10 00:20 | 10 security (AI brief Phase 4/7) | matching eval reviewed (no change, frozen); security review: fence escape fixed, apply-draft prompt fenced; architecture/security/release docs | API 365 pass; open: AI drafts submitted unseen when AUTO_SUBMIT_LIVE=1 | 7->7
2026-12-10 06:30 | 06 apply (AI brief, user decision) | AI drafts held for one-tap approval: filler sends only approved answers, hand-off ai_draft_needs_approval, app pre-fills draft with Approve & Fill | API 365, mobile 164 pass, tsc clean | 7->7
2026-12-10 08:30 | 09 backend / launch (user: AWS, no email, free) | free-launch switch (all gates + app copy), email-off reset path + fixed account-existence leak, 6 new job feeds + EU Greenhouse/Lever (57%->80% of 48,768 boards), existing DBs auto-schedule them, AWS one-server deploy (prod override, Caddy HTTPS, secret generator passes guard, S3 backups, least-privilege IAM, instance-role Bedrock) | API 367, ingestion 54, mobile 164, tsc clean; not booted (no Docker here) | 7->7
