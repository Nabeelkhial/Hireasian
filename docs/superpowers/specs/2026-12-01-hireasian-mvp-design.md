# HireAsian MVP Design

**Date:** 2026-12-01  
**Status:** Approved — 2026-12-01 (partner: mix both plans and proceed)  
**Sources:**
- UI/product: `hireasian-design-handoff/` (to live at `design/`)
- Architecture: Master Engineering Blueprint (§21–47)
- Partner: Expo + Next.js frontend choice confirmed

## Intent

HireAsian is an AI-native, mobile-first job marketplace. Candidates swipe jobs, see explained match scores, use AI to prepare applications, and track their search. Employers and AI-agent hiring come later. Success for launch: a candidate on a real phone completes onboarding, discovers matches, prepares an application with human approval, proves submission, and manages Plus entitlements—backed by real job data, not mocks alone.

## Goals

- Ship **candidate P0** on iOS and Android against the approved production stack.
- Match HireAsian design fidelity (screenshots, `.dc.html`, `handoff.md`, tokens).
- Unified job ingestion → Postgres → Typesense → personalized Discover feed.
- Durable application workflows (Temporal) with human approval; never invent facts.
- Lean ops: modular monolith, managed infra, cost-controlled AI, PostHog + Sentry + Langfuse.

## Non-goals (MVP / launch)

- Full employer recruiter portal (Phase 2 / P2) — schemas may anticipate it; UI/API stay minimal.
- AI agent marketplace (Phase 3 / design area `6-agent-marketplace-later`).
- Kubernetes, Kafka, OpenSearch, Celery+Temporal duplication, self-hosted LLMs.
- Deploying all shortlisted job scrapers as production systems (audit → extract/reference only).
- Final employer pricing (design may show `[PRICE]`; test bands $99/$299/$799 are later).

## Anti-goals

- Match score as “chance of getting hired.”
- Auto-answer or infer right-to-work / invent qualifications.
- Mark Applied without user confirmation or confirmation email.
- Use protected attributes (name, photo, age, gender, ethnicity, religion, nationality) in ranking.
- Burn free AI credits on AI failure.
- Hard-code store price strings.
- Blind copy of unlicensed / unverified open-source job repos.

## Constraints

- Design frame 390×844; tokens from `design/tokens/`; Space Grotesk + Inter; WCAG 2.1 AA.
- Candidate Plus: design paywall (localized store price; 7-day trial until product revises).
- Visa lists data-driven; legal check before launch.
- Cursor rule at `.cursor/rules/hireasian-design.mdc`.
- Four environments: local, development, staging, production.
- Browser workers never get unrestricted DB credentials.
- Open-source audit report required before locking ingestion connectors.

## Approaches considered

| Approach | Tradeoff |
| --- | --- |
| **A. Expo + Next.js clients over FastAPI modular monolith** (Postgres, Redis, Typesense, Temporal, LiteLLM) | Matches master blueprint; store IAP + real workers. **Chosen.** |
| B. Expo + Next over Supabase-only (Edge Functions, no FastAPI) | Faster day-one; fights blueprint (ingestion, Temporal agents, Typesense). Rejected. |
| C. Flutter or PWA-only | Weaker stack alignment / store story. Rejected. |

**Frontend decision (partner):** Expo candidate app + Next.js web (public now; employer/admin later shells).  
**Backend decision (blueprint):** FastAPI + PostgreSQL + pgvector — not Supabase-as-API. Supabase Auth remains the identity provider.

## Resolved builder questions

| Question | Decision | Source |
| --- | --- | --- |
| When does a candidate enter employer ranking? | **Not in launch MVP.** Applications are candidate-side (prepare → approve → execute/verify → tracker). Employer inbox/ranking is Phase 2. Hosted “quick apply” packages stay in candidate artifacts until employer portal ships. | Blueprint §27, §42 P2 |
| Company-site / external apply | Application agent prepares materials; execution via allowed automation or guided external submit; **Applied only with user proof or confirmation email.** | Design handoff + blueprint §46 |
| Employer verification | Deferred with employer portal; when built, **manual admin approve after work-email domain match** first (registry APIs later). | Blueprint §27; builder call for Phase 2 |
| First shippable “done” | **Candidate app on real devices** with job feed from ingestion + AI tools + tracker + subscriptions + minimal admin. Employer ranking is not on the launch critical path. | Blueprint §27, §42, §47 |

## Production technology standard

Do not fragment this stack without an ADR.

| Layer | Choice |
| --- | --- |
| Mobile | React Native, Expo, Expo Router, TS, Reanimated, Gesture Handler, Zustand, TanStack Query, RHF, Zod |
| Web | Next.js, TS, Tailwind, shadcn/ui (HireAsian tokens override defaults) |
| API | FastAPI, Pydantic, SQLAlchemy, Alembic |
| DB | PostgreSQL + pgvector |
| Search | Typesense (when feed/filter needs it; Postgres acceptable briefly in Phase 0–1) |
| Cache | Redis |
| Workflows | Temporal |
| AI | LiteLLM → OpenAI/Anthropic; Instructor optional; no LangChain/CrewAI stack pile-on |
| AI obs | Langfuse |
| Browser | Playwright isolated workers |
| Ingestion | Scrapy + selective Playwright; Python workers |
| Docs parse | PyMuPDF, python-docx; Tika/OCR only if needed |
| Storage | Cloudflare R2 (or S3); MinIO local |
| Auth | Supabase Auth (email, Google, Apple) + JWT validation in API |
| Billing | RevenueCat + StoreKit / Play; Stripe later for web if needed |
| Analytics | PostHog |
| Errors | Sentry |
| Push / email | Expo Push + Resend or Postmark |
| CI/CD | GitHub Actions, EAS Build |
| IaC | Docker + Terraform |
| Monitoring | OpenTelemetry, Prometheus, Grafana |
| Repo | pnpm + Turborepo (JS); uv + Ruff + Pyright/mypy (Python); independent lockfiles |

## Repository shape

Aligns with blueprint §30; HireAsian naming; design handoff included.

```
HireAsian/
├── design/                      # from hireasian-design-handoff
├── apps/
│   ├── mobile/                  # Expo — candidate (P0)
│   ├── web/                     # Next — public site (P0); employer/admin routes Phase 2+
│   ├── employer/                # optional later split; may start as apps/web routes
│   └── admin/                   # internal ops (P0 thin)
├── services/
│   ├── api/                     # FastAPI modular monolith
│   ├── ingestion/               # job sources
│   ├── general-workers/         # CV, AI gen, notifications
│   ├── browser-workers/         # Playwright; isolated secrets
│   └── ai-gateway/              # LiteLLM policies / may be module inside api initially
├── packages/
│   ├── contracts/               # OpenAPI / shared schemas
│   ├── types/
│   ├── design-system/           # tokens + RN/web primitives from design/
│   ├── config/
│   └── utils/
├── infrastructure/
│   ├── docker/
│   ├── terraform/
│   └── environments/{development,staging,production}/
├── docs/
│   ├── superpowers/specs/
│   ├── architecture/
│   ├── decisions/
│   └── ...
├── docker-compose.yml
└── .github/workflows/
```

**Modular monolith rule:** start with `services/api` modules; split workers by process/container, not by premature microservice boundaries. `ai-gateway` may live as a package/module until traffic justifies a separate service.

## Application & data rules (must not drift)

Product behaviour: `design/handoff.md` wins for screens, motion, paywall, a11y, analytics property bans.  
Platform behaviour: this doc + blueprint win for stack, workflows, ingestion, phasing.

- **Swipe:** design thresholds/stamps/undo; decisions idempotent.
- **Onboarding:** 12 steps / 5 sections; Continue names missing fields.
- **Paywall:** 3 free tailored applies / month then Plus; never before first matches seen.
- **Applied:** user confirmation or confirmation email only.
- **Application agent:** never invent quals, history, work auth, or screening answers; escalate unknowns; respect site ToS/robots; idempotency keys on submit.
- **Match / fit explanations:** from stored factor scores (candidate-facing Discover uses job↔profile fit; employer five-factor ranker ships with Phase 2).
- **AI ledger:** every call logged (user, feature, model, tokens, cost, success).
- **Deletion:** soft 30 days then hard.

## Phased delivery (engineering)

Treat blueprint as master schedule; map to HireAsian screens.

| Phase | Focus | HireAsian screens / outcomes |
| --- | --- | --- |
| **0** | Repo, CI, envs, contracts, design-system, auth skeleton, OSS audit start | `design/` in place; empty apps boot |
| **1** | Job ingestion pipeline + seed/search | Jobs in DB; admin job tools thin |
| **2** | Candidate onboarding | Onboarding 0–13, resume parse states |
| **3** | Discovery | Discover, Job, Saved, swipe analytics |
| **4** | AI career tools | Copilot, tailor, CResumes; cost quotas |
| **5** | Application agent | Apply, CAppPreview, CSubmitStatus, Temporal + browser workers |
| **6** | Tracker & monetization | Tracker, CAppDetail, paywall, RevenueCat, notifications |
| **7** | QA & launch | Edge states, device QA, stores |
| **8** | Employer + agents | Emp*, Ag* — after candidate traction |

**P0 launch gate** (blueprint §42): auth, profile, CV parse, ingestion, feed, swipe, match, save, AI tailor/cover letter, application prep + tracker, subscriptions, notifications, admin, analytics, security.  
**Not P0:** full employer portal, agent marketplace, referrals (P1), advanced interview/salary (P1 unless already in Plus design).

Aggressive ~12-week target is aspirational; job-source quality, automation reliability, and store review are schedule risks.

## Hosting (launch lean)

| Service | Hosting |
| --- | --- |
| API / workers | Fly.io, Render, or AWS ECS |
| Postgres / Redis | Managed |
| Temporal | Temporal Cloud |
| Typesense | Managed or single VM |
| Objects | Cloudflare R2 |
| Web | Vercel |
| Mobile | EAS Build |
| Analytics / AI | PostHog Cloud; external model APIs |

Indicative infra $280–$950/mo before AI inference and acquisition.

## Security (non-deferrable)

AuthZ RBAC (candidate / employer / admin); TLS; encryption at rest; private CV storage + signed URLs; secrets manager; rate limits; prompt-injection isolation; sandboxed browser workers; SSRF allowlists; PII redaction from logs; subscription entitlements server-side; account export/delete. Threat table: blueprint §24.

## Definition of done

A feature is done only with UI + API + migration + authz + validation + loading/empty/error + analytics + tests + a11y consideration + docs/monitoring as needed (blueprint §43). Pixel QA against `design/screenshots/` and behaviour against `.dc.html` + `handoff.md`.

## Open product questions (configurable; do not block Phase 0)

- 7-day free trial vs paid-from-start.
- Employer price bands when Phase 2 starts.
- Launch UI language set (12 listed in welcome).
- North Korea in country list.
- Scam-flag review owner / SLA.
- Which ingestion OSS candidates pass audit (ADOPT / EXTRACT / REFERENCE / REJECT).

## Calls made by the designer (check these)

1. **UI truth = HireAsian design handoff;** architecture/phasing truth = master blueprint. Where they conflict on *when* employer ships, blueprint wins (Phase 2).
2. **Supabase Auth only** — not Supabase as the application database/API.
3. **Employer + RankedCandidateCard** deferred to Phase 8/Phase 2 product; still keep ranking math in shared/docs for later.
4. **`ai-gateway` and worker splits** may start as modules/processes inside one deployable until scale requires reposplit.
5. **Typesense** adopted when search/filters need it; Phase 1 may index after Postgres is stable.
6. **Candidate Plus** follows design handoff limits/pricing UX; blueprint credit/ledger model applies under the hood.
7. **Repo root name** `HireAsian` (not `job-marketplace`); structure otherwise matches §30.
8. **Manual employer verification** when employer ships; no multi-country registry APIs at first.

## What’s left to the builder

- Exact package versions at scaffold time.
- First hosting vendor picks within the approved list.
- OSS audit execution and connector choice.
- Concrete prompt registry and model tiers per feature.
- Whether `apps/employer` and `apps/admin` are separate apps or Next route groups initially.
- Sprint ticket breakdown after this design is approved (writing-plans).

## Partner decisions already locked

- Expo + Next.js clients.
- Full production stack register (blueprint §22 / §45).
- Candidate-first launch; employer and agent marketplace later.
- Design fidelity from `hireasian-design-handoff`.
- Open-source shortlist is for audit, not blind deploy.
