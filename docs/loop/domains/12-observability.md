# 12 Observability and operations

10/10 means when something breaks in production, the team knows within minutes, knows why, and
has a runbook.

## What 10 looks like
- Structured logs with request ids; errors reported (Sentry or equivalent) on API, workers, mobile.
- Metrics/dashboards for apply outcomes (sent rate per site), ingestion freshness, queue depth.
- Alerts with thresholds; runbooks in `docs/operations/`.
- Product analytics events for the core funnel (resume -> swipe -> apply -> outcome).

## How to look
1. grep for the error reporter setup in `services/api/app/main.py` and `apps/mobile/app/_layout.tsx`.
2. Check `/ops/*` endpoints and `docs/operations/` cover each worker.
3. Use `product-tracking-skills:product-tracking-audit-current-tracking` for the funnel.

## Open gaps
- Done 2026-12-09: request ids + JSON access log existed; unhandled errors now log the traceback
  with the request id (tests/test_request_error_log.py).
- No hosted error reporter (Sentry or similar) on API, workers, mobile or web. Needs the user to pick
  a service and provide a DSN: ask once, mark blocked until then.
- Done 2026-12-09: mobile ApiError keeps the server's X-Request-Id; 5xx messages end with "(ref 3f2a9c1e)"
  so support can grep the API log; CORS exposes the header for web (lib/apiErrors.test.ts).
- Done 2026-12-09: the scheduler checks hourly and logs WARNING `autonomous_apply_sent_rate_low` (JSON)
  when a site's 24h sent rate is under 30% with 10+ finished attempts; /ops outcomes returns `alerts`.
  Still needs a log alert rule wired to a channel (waits on the error-reporter choice).
