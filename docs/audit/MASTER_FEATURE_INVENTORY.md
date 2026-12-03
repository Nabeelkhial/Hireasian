# Master Feature Inventory — HireAsian

**Date:** 2026-12-02 · **Milestone 0**  
**Legend:** A–G per `MASTER_PLATFORM_COMPLETION_AUDIT.md`

| Capability | Class | Primary source | APIs / surfaces | Tests / evidence | Notes |
| --- | --- | --- | --- | --- | --- |
| Health | B | `api/v1/health.py` | `GET /health` | `test_health.py` | |
| Candidate register/login | B | `api/v1/auth.py` | `/auth/*` | `test_auth_*` | |
| Refresh / logout | A/B | auth + `RefreshSession` | `/auth/refresh` | Phase 20 concurrency | Compose/local |
| Email verify / password reset | D/G | auth + `email/service.py` | request/confirm | auth_security (blocked w/o key) | Needs Resend |
| Account me / patch / delete / export | B | auth | `/auth/me` | phase privacy tests | |
| Employer auth | B | `employer.py` | `/employer/auth/*` | employer phase tests | |
| Jobs list/detail/report | B | `jobs.py` | `/jobs` | `test_jobs_*` | |
| Swipes | B | `swipes.py` | `/swipes` | swipe tests | |
| Saved jobs | B | `saved.py` | `/saved` | thin | |
| Applications prepare/patch | B | `applications.py` | `/applications` | application tests | |
| Application↔resume version | B | applications + tailor | `PUT .../resume-version` | Step 6.5 | |
| Resumes upload/facts/export | B | `resumes.py` | `/resumes/*` | resume tests | PDF yes; DOCX export no |
| Entitlements / QA plans | D | `entitlements.py` | `/entitlements` | entitlements tests | No store IAP |
| match-1.0 | B | `matching/engine.py` | `/jobs/{id}/match` | `test_matching_engine.py` | Frozen |
| Recommendations | B | matching recommend | `/recommendations` | intelligence tests | |
| Career assistant chat | D | `assistant/career.py` | `/assistant/chat` | phase13/14 | Provider budget |
| RI V2 | B | `resume_intelligence_v2` | `/me/resume-intelligence/v2*` | RI eval + API tests | |
| JSRI rj-2.0.0 | B | `job_specific_ri` | `/jobs/{id}/resume-analysis/v2*` | JSRI eval + API | |
| Tailor tailor-1.0.0 | A/B | `job_resume_tailoring` | `/jobs/{id}/resume-versions*` | Step 6.5 report | Compose PDF smoke |
| CPI cp-2.0.0 | A/B | `career_potential` | `/me/career-potential/v2*` | 134 eval + Compose | |
| Interview Intelligence | F | — | — | — | Milestone 2 |
| Autonomous apply | B | `autonomous_apply` | `/autonomous-apply/*` | Phase 21/22 | External ATS gated |
| In-app notifications | B | `notifications` | `/notifications/*` | `test_notifications.py` | |
| Push notifications | F/G | permission UI only | — | — | APNs/FCM |
| Email transactional | D/G | Resend module | — | blocked without key | |
| Email confirm webhook | D | `webhooks.py` | `/webhooks/email/application-confirmed` | finish_gaps | |
| Employer orgs/RBAC | B | employer models | `/employer/*` | employer phases | |
| Employer jobs CRUD | B | employer | jobs routes | employer tests | |
| ATS pipeline | B | ATS models | pipeline + ats pages | employer tests | |
| Employer interviews | B/C | ATS interviews | web + API | | No external calendar |
| Employer talent search | D | talent page | | | |
| Employer messaging | D | messages in notifications | | | No EmpMessages |
| Employer billing | F/E | stub page | | | |
| Marketplace ops | D | `marketplace.py` + admin_ops | `/marketplace` `/ops` | scattered | |
| Ingestion adapters | B | `hireasian_ingestion` | CLI + scheduler | ingestion tests | |
| Typesense search | B | `modules/search` | jobs index | search seams | |
| Temporal workflows | D | optional compose profile | | seam tests | Default off |
| Mobile discover/apply/resume/CPI/JSRI/tailor | B/C | `apps/mobile` | Expo routes | vitest partial; native G | |
| Mobile paywall | D | `paywall.tsx` | entitlements QA | Restore noop | |
| Employer web portal | B/C | `apps/web` | Next routes | historical Playwright | |
| Design system | B | `design/` + tokens | 78 screens | | Agent marketplace later = out |
| CI workflow | C | `.github/workflows/ci.yml` | | Remote green unproven | |
| Production monitoring/backups | F/G | — | | | P0 |

## Mobile route inventory (candidate)

Tabs: Discover, Applications, Saved, AI Career, Profile.  
Stack highlights: onboarding, resume/*, job/*, apply/*, application/*, career-potential/*, autonomous-apply/*, paywall, settings, notifications.

## Employer web route inventory

`/employer` overview, jobs (+new, detail, pipeline), talent, assistant, team, interviews, settings, notifications, billing (stub), onboarding, `ats/[atsId]`, auth.

## Do not rebuild

match-1.0 · RI V2 · RQ · JSRI · Tailoring · CPI · Phase 21/22 consent model · Employer ATS core · Discover swipe · Agent marketplace (unless requested).
