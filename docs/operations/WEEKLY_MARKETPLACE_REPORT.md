# Weekly marketplace report

**Date:** 2026-12-02  
**API:** `GET /api/v1/marketplace/reports/weekly`  
**Auth:** Ops — header `X-Ops-Token: <HIREASIAN_OPS_TOKEN>` (`require_ops_auth`)  
**Implementation:** `services/api/app/modules/marketplace/weekly_report.py`

---

## How to call

### Local Compose (API on default port)

```bash
export HIREASIAN_OPS_TOKEN="<from compose env>"
curl -sS \
  -H "X-Ops-Token: ${HIREASIAN_OPS_TOKEN}" \
  "http://localhost:8000/api/v1/marketplace/reports/weekly?days=7" \
  | jq .
```

| Query param | Default | Meaning |
| --- | --- | --- |
| `days` | 7 | Rolling window for **event-backed** metrics (`last_{days}_days`) |

**Without token:** request denied (fail-closed).  
**Compose 2026-12-02:** ops token **present** — endpoint usable.

Response shape: `{ "data": { ... } }` with `generated_at`, `period_start`, `period_end`, `environment_note`, sections `supply`, `demand`, `activity`, `outcomes`, `retention`.

---

## Metric definitions (numerator / denominator / period)

Each metric object includes:

| Field | Meaning |
| --- | --- |
| `name` | Stable key |
| `numerator` | Count in scope |
| `denominator` | For rates; `null` if not applicable |
| `rate` | `numerator/denominator` rounded 4 dp when denominator &gt; 0 |
| `reporting_period` | `point_in_time` or `last_{N}_days` |
| `definition` | Human-readable SQL/event rule |
| `source` | `organizations`, `jobs`, `candidates`, `marketplace_events`, `applications`, `ats_applications`, `swipes` |

### Supply (inventory unless noted)

| Name | Numerator | Denominator | Period |
| --- | --- | --- | --- |
| `verified_employers` | `verification_status=verified` orgs | — | point_in_time |
| `pending_verification_orgs` | `verification_status=pending` | — | point_in_time |
| `active_employer_owned_jobs` | employer + `published` + `is_active` | — | point_in_time |
| `sourced_jobs_active` | `ownership=sourced` + `is_active` | — | point_in_time |
| `jobs_requiring_review` | employer + `pending_review` | — | point_in_time |
| `jobs_published_events` | `job_published` events | — | last_N_days |

### Demand

| Name | Numerator | Denominator | Period |
| --- | --- | --- | --- |
| `registered_candidates_total` | candidates `deleted_at IS NULL` | — | point_in_time |
| `registered_candidates_test_heuristic` | test email heuristic | all candidates | point_in_time |
| `registered_candidates_non_test_heuristic` | non-test emails | all candidates | point_in_time |
| `completed_profiles_resume_ready` | `resume_status=ready` | all candidates | point_in_time |
| `discoverable_profiles` | `discoverable_to_employers=true` | all candidates | point_in_time |
| `candidate_registrations_period` | `candidate_registered` events | — | last_N_days |
| `employer_registrations_period` | `employer_registered` events | — | last_N_days |

### Activity

| Name | Numerator | Denominator (if &gt;0) | Period |
| --- | --- | --- | --- |
| `job_views` | `job_viewed` | — | last_N_days |
| `saved_jobs` | `job_saved` | — | last_N_days |
| `applications_started` | `application_started` | `job_views` | last_N_days |
| `applications_submitted` | `application_submitted` | `applications_started` | last_N_days |
| `applications_reviewed` | `applicant_reviewed` | `applications_submitted` | last_N_days |
| `legacy_applications_rows` | `applications` count | — | point_in_time |
| `saved_jobs_legacy_swipes` | interested+priority swipes | — | point_in_time (fallback) |

**Semantic rules:** `job_viewed` ≠ application; views do not imply apply.

### Outcomes

| Name | Numerator | Denominator (if &gt;0) | Period |
| --- | --- | --- | --- |
| `shortlists` | `candidate_shortlisted` | `applications_submitted` | last_N_days |
| `interviews` | `interview_scheduled` | `shortlists` | last_N_days |
| `offers` | `offer_created` | `interviews` | last_N_days |
| `hires` | `candidate_hired` | `offers` | last_N_days |
| `ats_rows` | `ats_applications` count | — | point_in_time |

### Retention

| Name | Definition | Status when empty |
| --- | --- | --- |
| `candidate_return_7d` | Candidates with marketplace events on ≥2 distinct UTC days ÷ those with ≥1 day in window | **`UNKNOWN`** (`numerator`/`denominator` null, `status: UNKNOWN`) |
| `candidate_return_30d` | Same, 30-day window | **UNKNOWN** |
| `employer_return_30d` | Orgs with ≥2 distinct event days ÷ orgs with ≥1 | **UNKNOWN** |

---

## Filled template — week of 2026-12-02 (Compose)

**Classification:** **TEST/STAGING — not production.**  
**Do not** present these numbers as market traction.

### Header

| Field | Value |
| --- | --- |
| `generated_at` | (live from API when called) |
| `reporting_period` | `last_7_days` |
| Environment | Compose Docker |

### Supply — point in time

| Metric | Numerator | Denominator | Rate | Label |
| --- | ---: | ---: | --- | --- |
| verified_employers | **0** | — | — | STAGING |
| pending_verification_orgs | 1 | — | — | TEST (Phase8 Co path) |
| active_employer_owned_jobs | **0** | — | — | — |
| sourced_jobs_active | **1614** | — | — | Ingestion, not employer KPI |
| jobs_requiring_review | **1** | — | — | TEST |
| jobs_published_events (7d) | **0** * | — | — | *Expect 0 until post-migration events |

### Demand — point in time

| Metric | Numerator | Denominator | Rate | Label |
| --- | ---: | ---: | --- | --- |
| registered_candidates_total | **20** | — | — | TEST |
| registered_candidates_test_heuristic | **20** | 20 | 1.0 | TEST |
| registered_candidates_non_test_heuristic | **0** | 20 | 0.0 | — |
| completed_profiles_resume_ready | **13** | 20 | 0.65 | TEST |
| discoverable_profiles | **0** | 20 | 0.0 | — |
| candidate_registrations_period (7d) | **0** * | — | — | *Events |
| employer_registrations_period (7d) | **0** * | — | — | *Events |

### Activity — last 7 days (marketplace_events)

| Metric | Numerator | Denominator | Rate | Notes |
| --- | ---: | ---: | --- | --- |
| job_views | **0** | — | — | No events in window |
| saved_jobs | **0** | — | — | |
| applications_started | **0** | — | — | |
| applications_submitted | **0** | — | — | |
| applications_reviewed | **0** | — | — | |
| legacy_applications_rows | **7** | — | — | TEST; not event-confirmed funnel |

### Outcomes

| Metric | Numerator | Denominator | Rate |
| --- | ---: | ---: | --- |
| shortlists | **0** | — | — |
| interviews | **0** | — | — |
| offers | **0** | — | — |
| hires | **0** | — | — |
| ats_rows | **0** | — | — |

### Retention

| Metric | Status |
| --- | --- |
| candidate_return_7d | **UNKNOWN** (insufficient marketplace_events) |
| candidate_return_30d | **UNKNOWN** |
| employer_return_30d | **UNKNOWN** |

### Manual cross-checks (same day)

| Check | Value |
| --- | ---: |
| Applications `awaiting_approval` / `applied` | 6 / 1 (TEST) |
| Bootstrap apply-url jobs | 3 |
| Match eval P@10 (offline synthetic) | 0.50 — not in weekly API |

---

## Reporting hygiene

1. Always print `environment_note` from API in leadership summaries.  
2. Report **two** candidate counts: total vs `non_test_heuristic`.  
3. Never cite `sourced_jobs_active` as “employer jobs live”.  
4. When retention is `UNKNOWN`, do not substitute 0%.  
5. Compare `legacy_applications_rows` to event funnel — divergence means legacy-only activity.

---

## Related docs

- `docs/marketplace/MARKETPLACE_EVENT_TAXONOMY.md`
- `docs/marketplace/PHASE_10_BASELINE_AUDIT.md`
- `docs/operations/PILOT_OPERATIONS_RUNBOOK.md` §7