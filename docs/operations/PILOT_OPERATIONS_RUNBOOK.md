# Pilot operations runbook

Date: 2026-12-02  
Audience: ops, support, founding team  
Honesty: use **measured** metrics only. See `docs/marketplace/PHASE_10_BASELINE_AUDIT.md`.

## Pilot posture

| Principle | Action |
| --- | --- |
| **Small before broad** | Cap employer invites; no paid acquisition until funnel + verification SLOs hold |
| **No fabricated traction** | Weekly report uses ops inventory + funnel APIs, not dashboard vanity |
| **Two-sided readiness** | Supply = sourced ingestion; demand = verified employers with published jobs |
| **Credentials** | Email/LLM **BLOCKED** without keys — pilot comms may be manual |

**Compose reality (2026-12-02):** ~20 test candidates, **0** discoverable, **1614** sourced jobs, **0** published employer jobs, **0** verified orgs, **0** ATS interviews/hires. Pilot metrics in staging start near zero.

## 1. Employer onboarding

| Step | Owner | Verification |
| --- | --- | --- |
| Employer registers | Product | `employer_registered` event (post-migration) |
| Org profile completed | Employer | `GET /marketplace/orgs/{id}/activation` → `org_setup` |
| Verification application | Employer | `POST .../verification-request`; status `pending` |
| Manual review | Ops | Queue `GET /ops/organizations/verification-queue` |
| Approve/reject | Ops | `POST /ops/organizations/{id}/verify` with notes + timestamp |
| First job publish | Employer | Verified → published; unverified → `pending_review` only |

**Do not** auto-verify on corporate email domain (`business_email_domain_match` is a signal).

## 2. Candidate acquisition tracking

| Source | Tracking today | Pilot action |
| --- | --- | --- |
| Organic / referral | **NOT PERSISTED** on candidate row | Add UTM capture in a future phase; until then log manually in weekly sheet |
| Test registrations | `@example.com` in Compose | Exclude from pilot KPIs |
| Discoverability opt-in | `discoverability_enabled` event + inventory `candidates_discoverable` | Report opt-in rate = discoverable ÷ active candidates |

Funnel (ops): `GET /api/v1/marketplace/funnels/candidate?days=7` — remember **job_viewed ≠ application**.

## 3. Support

| Channel | Phase 10 state |
| --- | --- |
| In-app employer messages | API exists; email delivery **BLOCKED** |
| Candidate help | Existing web/candidate flows |
| Ops escalation | See §6 |

Support macros should state verification and publish delays explicitly for unverified orgs.

## 4. Job quality

| Check | Tool |
| --- | --- |
| Sourced job health | Existing ingestion ops (`docs/operations/JOB_INGESTION_OPERATIONS.md`) |
| Employer job spam | Manual review while `pending_review` |
| Closed/stale listings | Employer pause/close; ingestion dedup |

Pilot employers: require title + description before publish (API 422 otherwise).

## 5. Fraud and abuse

| Risk | Control |
| --- | --- |
| Fake employers | Verification queue + manual ops |
| Talent scraping | Employer talent rate limits + audit (Phase 9) |
| Ops token leak | Rotate `HIREASIAN_OPS_TOKEN`; fail-closed if unset |
| Inflated metrics | Funnel definitions forbid view→apply and shortlist→interview equivalence |

Report suspicious orgs: reject verification, set jobs `pending_review` or archived.

## 6. Escalation

| Severity | Example | Path |
| --- | --- | --- |
| P1 | Ops auth bypass, data leak | Stop API deploy; revoke tokens |
| P2 | Verification backlog &gt; 5 business days | Assign reviewer; communicate SLA to waiting employers |
| P3 | Single employer publish stuck in `pending_review` | Check org verification_status; ops approve or explain rejection |

## 7. Weekly report template

Copy each week; fill from ops APIs only.

```markdown
## Week of YYYY-MM-DD

### Inventory (as_of from GET /marketplace/inventory)
- candidates_registered:
- candidates_discoverable:
- jobs_sourced_active:
- jobs_employer_published:
- orgs_verified:
- ats_applications / interviews / hires:

### Candidate funnel (days=7)
- registered → onboarding → profile → job_viewed → application_started → application_submitted
- Note any stage with denominator 0 (report N/A, not 0%)

### Employer funnel (days=7)
- employer_registered → org_created → verified → job_published → applicant → shortlist → interview → hire

### Verification queue
- pending count (verification-queue meta.count)
- decisions this week (manual log: org id, reviewer, outcome)

### Incidents / abuse
-

### Blockers
- Email: BLOCKED / live
- LLM: BLOCKED / live

### Pilot cap status
- employers invited / cap:
- marketing paused? Y/N
```

## 8. Go / no-go before marketing

| Gate | Minimum evidence |
| --- | --- |
| Verification SLA | Process documented + queue owner |
| Funnel queries | Ops token works; inventory matches SQL spot checks |
| Match eval | ≥100 offline pairs; precision@K recorded (offline) |
| Performance | `benchmark_marketplace.py` RESULTS filed |
| Email (if promised) | Resend key + deliverability test — else **do not** promise automated invites |

**Do not** launch broad marketing while Compose-equivalent metrics show zero verified employers and zero hires unless the pilot scope is explicitly **candidate-only job discovery**.