# 11 Performance

10/10 means the app feels instant: cold start under 2 s, Discover's first card under 1 s on a warm
API, list scrolling at 60fps, API p95 under 300 ms for main endpoints.

## What 10 looks like
- Measured numbers in the log for cold start, first card, swipe latency and API p95.
- No N+1 queries on jobs, applications and swipes endpoints; indexes for every filter.
- Images sized and cached; lists virtualised.

## How to look
1. Time `GET /api/v1/jobs`, `/applications`, `/saved` with curl against the local API (10 runs each).
2. Turn on SQL echo for one request and count queries.
3. Profile Discover in the simulator.

## Baseline (2026-12-09, local API on SQLite, 10 runs each, warm)
- /jobs?limit=20 p50 13ms; with q= p50 18ms p95 21ms; /applications p50 3ms; /saved p50 4ms; unread-count p50 3ms.

## Open gaps
- Closed 2026-12-09: the 3.2 s first /jobs was the dev server's --reload restart. Cold in-process first
  request is 0.46 s (mostly TestClient start), second 18 ms; request auth is a local JWT decode
  (Supabase is only called at sign-in). No change needed.
- Mobile cold start and time to first Discover card: not measured on a device. Bundle measured 2026-12-09
  (expo export ios): 6.0 MB Hermes bytecode, 8.7 MB source. Largest: react-native 2.2 MB, expo-router 1.4,
  zod 1.0, reanimated 0.85, gesture-handler 0.45, @openuidev 0.25. zod (~11% of the bundle) arrived with
  the OpenUI assistant (lib/openui/schema.ts + @openuidev/lang-core) and loads at startup with every
  route. Fix belongs to that work: try zod/mini or a lazy-loaded assistant route.
- Done 2026-12-09 on Postgres 16 (707 jobs copied from dev-real.db, signed-in candidate, 20 runs):
  /jobs p50 14.9 ms p95 17.6; /jobs exclude_swiped 13.1/14.1; /auth/me 3.4/3.4; /applications 4.8/5.1.
  Script: scratchpad bench.py (copies SQLite rows into a migrated PG, times via TestClient).
- Done 2026-12-09 at 50,197 jobs on Postgres 16 (p50/p95): feed 34.9/35.4 ms, exclude_swiped 35.1/35.5,
  country=PK 4.2/4.4, /auth/me 3.2, /applications 4.5/4.7. Keyword q=engineer 390/408 ms on the SQL
  path (ILIKE %q% over 5 columns incl. description = full scan).
- Keyword search in production goes through Typesense (TYPESENSE_ENABLED defaults on, in compose); the
  390 ms is the fallback only. If the fallback must stay fast: pg_trgm GIN indexes on title,
  company_name, description_text (Postgres-only migration). Typesense p95 at 50k: not measured.
