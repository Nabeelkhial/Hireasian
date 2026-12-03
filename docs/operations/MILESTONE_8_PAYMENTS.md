# Milestone 8 — Payments honesty (lab pass)

**Date:** 2026-12-02

## Shipped

| Item | Evidence |
| --- | --- |
| `billing_source` on `GET /entitlements` (`qa` \| `none`) | `entitlements.py`, `tests/test_milestone_billing.py` |
| Store webhook stub | `POST /api/v1/webhooks/billing/store` (403/401 without ALLOW + signature) |
| Mobile billing honesty vitest | `apps/mobile/lib/billing/honesty.test.ts` |

## Deferred

- RevenueCat / store receipts (M0-R062)