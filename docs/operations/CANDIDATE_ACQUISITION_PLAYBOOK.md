# Candidate acquisition playbook

**Date:** 2026-12-02  
**Geography:** Pakistan (PK) + GCC (UAE, KSA, Qatar, Bahrain, Kuwait, Oman)  
**Honesty:** Compose has **20 test candidates only** — this playbook describes **how to run acquisition**, not current traction.

---

## Goals (Phase 11)

| Goal | Target | Measured (Compose) |
| --- | --- | --- |
| Real registered candidates | TBD per channel | **0** non-test heuristic |
| Profiles `resume_ready` | Majority of acquired cohort | 13/20 **TEST** |
| Applications to **verified employer-owned** jobs | Primary success metric | **0** published employer jobs |
| Sourced job discovery | Secondary (browse/apply) | 1614 sourced active — not employer supply |

**Do not** launch paid acquisition until: (1) ≥1 verified employer with published job, (2) `RESEND_API_KEY` live for essential comms.

---

## Positioning

- HireAsian helps PK/GCC talent discover roles and prepare assisted applications.
- Match scores are **fit guidance**, not probability of hire (product + design rule).
- **Discoverability is optional** — candidates can browse and apply without employer talent visibility (`discoverability_optional: true` in activation API).

---

## Matching and job eligibility

| Rule | Detail |
| --- | --- |
| Match marketing | Emphasize skills, location, work mode — not demographics |
| Verified employer jobs | Concierge pilot **primary** apply targets once published |
| Sourced jobs | Clearly labeled in UI/copy as aggregated listings; apply may leave platform |
| Offline match quality | Synthetic eval P@10 = **0.50** after Phase 11 — regression guard only |

Do **not** promise “matched to verified employers only” until verified publish inventory &gt; 0.

---

## Channels (PK + GCC)

| Channel | Fit | Tracking today |
| --- | --- | --- |
| Founders / communities (tech, remote work PK) | High trust, low volume | Use `acquisition_source` on register |
| University / bootcamp partners | Resume-ready cohorts | `acquisition_source=partner_<slug>` |
| LinkedIn organic | Employer-aware audience | `acquisition_source=linkedin_organic` |
| Referral | High intent | `acquisition_source=referral_<code>` |
| Paid social / search | **Hold** until employer supply + email | — |

### Attribution API

`POST /api/v1/auth/register` accepts optional `acquisition_source` (max 64 chars). Stored in **`profile.attribution`** (alongside emission of `candidate_registered` when emitters active).

**Example:**

```json
{
  "email": "user@real-domain.com",
  "password": "...",
  "acquisition_source": "pk_launch_whatsapp_dec2026"
}
```

Ops should maintain a canonical list of allowed source strings to avoid unqueryable sprawl.

---

## Consent and privacy rules

| Topic | Rule |
| --- | --- |
| Discoverability | Opt-in only; never default on |
| Employer talent view | Anonymized card until policy docs say otherwise |
| Right-to-work | User-declared; **never** auto-answer or infer for ranking |
| Resume / PII | Stored in app DB; do not export to spreadsheets without consent |
| Marketing email | Requires working Resend + unsubscribe process — **BLOCKED** today |
| Test accounts | No `@example.com` in production acquisition campaigns |

---

## Onboarding quality bar

Use `GET /api/v1/marketplace/me/activation` for checklist:

1. Account  
2. Resume ready (confirmed experience + skills)  
3. ≥3 skills  
4. Preferences (locations, modes, roles)  
5. Optional: discoverability  

**Baseline:** 0/20 discoverable — acceptable for browse-only pilot.

---

## Metrics to report weekly

Copy from `GET /api/v1/marketplace/reports/weekly` and label TEST vs real:

| Metric | Definition | Compose (TEST/STAGING) |
| --- | --- | --- |
| `registered_candidates_total` | Active candidates | 20 (TEST) |
| `registered_candidates_non_test_heuristic` | Real heuristic | 0 |
| `completed_profiles_resume_ready` | `resume_status=ready` | 13 |
| `discoverable_profiles` | Opt-in employer search | 0 |
| `candidate_registrations_period` | Event in window | Likely 0 pre-traffic |
| `job_views` / `application_submitted` | Funnel events | Likely 0 until emitters + traffic |
| Retention 7d/30d | ≥2 event days | **UNKNOWN** if no events |

Supplement with manual UTM sheet until web captures full attribution.

---

## Operator runbook (acquisition week)

1. Confirm employer CRM has ≥1 **Verified** + **Published** job (else cap spend at zero).  
2. Set `acquisition_source` per campaign.  
3. Monitor activation API samples (5 accounts/week) for resume_ready rate.  
4. Escalate BLOCKED email to engineering before promising “confirmation email”.  
5. Exclude `@example.com` from all external dashboards.

---

## Related docs

- `docs/marketplace/CANDIDATE_ACTIVATION.md`
- `docs/operations/WEEKLY_MARKETPLACE_REPORT.md`
- `docs/operations/CANDIDATE_ACQUISITION_PLAYBOOK.md` (this file)
- `docs/operations/EMPLOYER_ONBOARDING_PLAYBOOK.md`