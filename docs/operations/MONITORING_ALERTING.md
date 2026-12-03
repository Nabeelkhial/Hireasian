# Monitoring & alerting (lab design)

**Status:** Design + API hooks. Full APM vendor wiring is ops-owned.

## Signals (already or now available)

| Signal | Endpoint / source | Alert idea |
| --- | --- | --- |
| Liveness | `GET /api/v1/health` | Non-200 for 2m |
| Readiness | `GET /api/v1/health/ready` | `status!=ready` |
| Process metrics | `GET /api/v1/health/metrics` | Unexpected restart storm |
| Integrations honesty | `GET /api/v1/integrations/status` | Unexpected flip to ready without change control |
| Outbox backlog | `GET /api/v1/ops/outbox/stats` (ops token) | Pending > threshold |
| Access logs | JSON `hireasian.access` + `X-Request-Id` | 5xx rate |
| Compose / k8s | Container healthchecks | Restart loops |

## Do not alert on

- Email/push `blocked` in lab (expected without ESP/APNs)
- Store billing webhook `blocked` without allow flag

## Next ops steps

1. Scrape health/ready from load balancer health checks.
2. Ship access logs to your log stack (Datadog/Loki/CloudWatch).
3. Page on-call for S1 (auth down, data loss, false Applied).
