# Pilot data hygiene

**Date:** 2026-12-02  
**Principle:** **Do not auto-delete** test data. Label it, quarantine in planning, and never wipe Compose without backup.

---

## Why this matters

Compose today is a **staging laboratory**, not production traction. Mis-reporting test counts as KPIs is a pilot failure mode worse than messy data. Operators need an inventory and a **manual** cleanup plan — not scripts that run unattended against shared databases.

---

## Measured test inventory (Compose 2026-12-02)

### Candidates (20 total — **ALL TEST**)

| Heuristic | Rule | Count |
| --- | --- | ---: |
| Email domain | `@example.com` and/or test heuristics in weekly report (`@example.`, `@test.`, `persona`, `phase8_`, `+test@`) | 20 |
| Discoverable | `discoverable_to_employers = true` | 0 |
| Resume status | `ready` / `draft` / other (missing) | 13 / 2 / 4 |

**Action:** Exclude entire cohort from “registered candidates” KPIs in external reporting. Internal engineering may keep rows for regression.

### Employers

| Entity | Identifier pattern | Status |
| --- | --- | --- |
| Organization | `Phase8 Co` | `verification_status` ≠ verified (unverified) |
| Employer user | `phase8_*@example.com` | TEST |
| Employer-owned job | 1 row | `posting_status = pending_review` |
| Published employer jobs | — | **0** |

### Jobs

| Bucket | Count | Notes |
| --- | ---: | --- |
| Sourced active | 1614 | Ingestion inventory — **not** employer-owned |
| Bootstrap apply-test | 3 | Nova / Harbor / Bamboo or `example.com` apply URLs |

Never represent sourced listings as verified employer supply in CRM or marketing.

### Applications & ATS

| Table | Count | Notes |
| --- | ---: | --- |
| `applications` | 7 | 6 `awaiting_approval`, 1 `applied` — TEST actors |
| `ats_applications` | 0 | No employer pipeline exercised |

### Events

| Source | State |
| --- | --- |
| `marketplace_events` | No historical backfill for Phase 1–9 actions; counts reflect post–Phase 10 emitters only |

---

## Reviewed cleanup **plan** (not executed automatically)

### 1. Classification flags (recommended future schema / ops sheet)

Until DB flags exist, maintain a spreadsheet column:

| Flag | Meaning |
| --- | --- |
| `TEST` | Safe to ignore in KPIs |
| `QUARANTINE` | Do not delete; hide from employer talent search |
| `PILOT_REAL` | Consented real user/org — include in KPIs |
| `PROD` | Lives in production database only |

**Do not** bulk-update production without migration review.

### 2. Separate production database

| Environment | Data policy |
| --- | --- |
| Compose / dev | Test-heavy; `@example.com` allowed |
| Staging (future) | Copy **structure** not full Compose dump; seed minimal fixtures |
| Production | **No** `@example.com` registrations except internal smoke accounts in allowlist |

### 3. Never wipe Compose without backup

Before any `docker compose down -v`, `DROP DATABASE`, or restore:

1. `pg_dump` full Compose DB to dated artifact.
2. Export weekly report JSON: `GET /api/v1/marketplace/reports/weekly?days=7` with ops token.
3. Log row counts: candidates, orgs, employer jobs, marketplace_events.

### 4. Keep test / prod separated

| Rule | Rationale |
| --- | --- |
| No production API keys in Compose `.env` | Prevents accidental mail to real users |
| No real candidate PII in Compose without `PILOT_REAL` label | GDPR/consent |
| Ops uses different `HIREASIAN_OPS_TOKEN` per environment | Token leak scope |

---

## Recommended manual actions for operators

| # | Action | Owner | Auto? |
| --- | --- | --- | --- |
| 1 | Tag all 20 candidates `TEST` in ops sheet | Ops | Manual |
| 2 | Tag `Phase8 Co` + `phase8_*@example.com` `TEST` | Ops | Manual |
| 3 | Weekly: compare inventory to this doc + weekly report `registered_candidates_test_heuristic` | Ops | Manual |
| 4 | Reject verification for obvious test orgs if submitted to shared staging | Ops | Manual |
| 5 | When first **real** org onboarded, create **new** org row — do not repurpose Phase8 | Ops | Manual |
| 6 | Before marketing: provision **prod DB** empty of example.com rows | Eng | Manual migration |
| 7 | Document attribution for real signups via `acquisition_source` on register → `profile.attribution` | Growth | Manual API field |

**Explicit:** No cron job, no migration, and no operator runbook step in Phase 11 **deletes** candidate or employer rows.

---

## SQL spot checks (read-only)

Run against Compose for weekly reconciliation (adjust connection per your setup):

```sql
-- Test heuristic candidates (approximates weekly_report._is_test_email)
SELECT COUNT(*) FROM candidates
WHERE deleted_at IS NULL
  AND (
    LOWER(email) LIKE '%@example.%'
    OR LOWER(email) LIKE '%@test.%'
    OR LOWER(email) LIKE '%persona%'
    OR LOWER(email) LIKE '%phase8_%'
    OR LOWER(email) LIKE '%+test@%'
  );

SELECT verification_status, COUNT(*) FROM organizations GROUP BY 1;
SELECT posting_status, COUNT(*) FROM jobs WHERE ownership = 'employer';
SELECT COUNT(*) FROM jobs WHERE ownership = 'sourced' AND is_active;
SELECT status, COUNT(*) FROM applications GROUP BY 1;
SELECT COUNT(*) FROM ats_applications;
SELECT COUNT(*) FROM marketplace_events;
```

---

## Related docs

- `docs/operations/WEEKLY_MARKETPLACE_REPORT.md` (test vs real metrics)
- `docs/marketplace/PHASE_10_BASELINE_AUDIT.md`