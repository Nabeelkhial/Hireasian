# Phase 9 Audit — Employer Experience & Production Readiness

Date: 2026-12-02  
Status: **Audit complete — implementation may proceed from this document.**

## 1. What exists after Phase 8 (reuse)

| Layer | Status | Paths |
| --- | --- | --- |
| Employer JWT (`typ=employer`) | Working | `app/auth.py` |
| Candidate JWT (`typ=candidate`) | Working | `app/auth.py` |
| Org + memberships + invites + audit | Working API | `models/employer.py`, `api/v1/employer.py` |
| RBAC matrix | Working | `modules/employer/permissions.py` |
| Employer-owned jobs | Working API | `Job.ownership`, lifecycle actions |
| ATS applications / stages / notes / tags | Working API | `models/ats.py` |
| Opt-in talent search | Working API | `GET /employer/orgs/{id}/talent` |
| Recruiter AI (deterministic gateway) | Working offline | `POST .../assistant` |
| Analytics aggregates | Working API | `GET .../analytics` |
| Messaging queue | Working (queued only) | `employer_messages` |
| Agent credentials (dormant) | Working | `hiring_agent_credentials` |
| Design employer screens | Spec only | `design/screens/4-employer/*` |
| Web app | Marketing only | `apps/web` (Next 15 + tokens) |
| Mobile | Candidate only | `apps/mobile` |
| Tests | API 83 / Ingestion 33 | `test_employer_platform.py` (8 cases) |

## 2. Incomplete / missing for a usable product

| Gap | Severity | Notes |
| --- | --- | --- |
| **No employer frontend** | Critical | Signup/login pages say “employer portal later” |
| **`/ops/*` unauthenticated** | Critical security | Comment says protect in production; not done |
| **No HTTP rate limits** | High | Auth, invites, talent, AI open to abuse |
| **Invite revoke API missing** | Medium | Model has `revoked_at`; no route to set it |
| **No `reopen` job action** | Medium | Spec requires reopen; only pause/close/archive |
| **Stage naming** | Low | API uses `under_review`; UI may say “Reviewing” — map in UI |
| **No dashboard aggregate endpoint** | Medium | Frontend would N+1 jobs+analytics+ATS |
| **No resume preview for ATS** | Medium | Contact unlock exists; no authorized resume fetch route |
| **No live email ESP** | High (product) | Invitations return token only |
| **No live LLM** | High (product) | Gateway handlers deterministic |
| **No employer billing** | Low | Placeholder acceptable |
| **Talent = Postgres scan** | Medium | OK until evidence for Typesense; add rate limit + pagination |
| **Manual org verification** | Medium | No secured ops verify route for orgs |
| **Interview calendar** | Out of scope | Stage-only |

## 3. Security vulnerabilities (confirmed)

1. **Public ops surface** — anyone can sync boards, reindex, purge accounts, read ingestion metrics, geo-backfill.
2. **AI usage meter** — `GET /ops/ai/usage` (intelligence router) also unauthenticated.
3. **Invite token in API response** — acceptable for MVP if rate-limited; must not email-claim delivery.
4. **Talent harvesting** — unauthenticated blocked, but authenticated recruiters can page 200 candidates with only soft limit on `limit<=50`; need request rate limits + audit.
5. **Resume notes returned on note POST with `include_contact=True`** — verify email not leaked unless `resume_unlocked`.
6. **Token separation** — implemented; needs regression expansion for every mutation.

## 4. Frontend architecture decision

**Reuse `apps/web` (Next.js App Router)** under `/employer/*` routes.  
Do **not** create a separate app unless design requires it. Use `@hireasian/tokens`, Inter + Space Grotesk already in root layout. Client-side fetch to API with employer Bearer token in `localStorage` / cookie (httpOnly preferred later; MVP: memory + localStorage with CSRF-safe same-site).

## 5. Integration readiness

| Integration | Credentials in env? | Plan |
| --- | --- | --- |
| Email (Resend/Postmark) | Unknown / likely missing | Interface + BLOCKED if no key |
| LLM (OpenAI-compatible) | Unknown / likely missing | Extend `ai_gateway.complete` + BLOCKED if no key |

## 6. Non-negotiables (carry forward)

- Do not change candidate API contracts.
- Do not convert `ownership=sourced` into employer-editable jobs.
- Do not fabricate delivery or verification.
- Do not mark complete without tests.
- Hiring decisions remain human-controlled.

## 7. Implementation order for Phase 9

1. Security hardening (ops auth, rate limits, invite revoke, tests)
2. Dashboard aggregate API + resume preview (authorized)
3. Employer web UI (auth → dashboard → jobs → ATS → talent → team → AI)
4. Email + LLM interfaces (live if keys present, else BLOCKED)
5. Analytics event hygiene + docs + regression report
