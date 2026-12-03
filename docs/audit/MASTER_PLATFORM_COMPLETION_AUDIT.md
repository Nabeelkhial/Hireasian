# Master Platform Completion Audit — HireAsian

**Milestone:** 0 (audit only)  
**Date:** 2026-12-02  
**Mode:** Read-mostly inventory from source + existing ops/step reports  
**Production deployment:** Not authorised  

## Purpose

Establish the **actual** state of HireAsian after Steps 1–7 (including RI V2, JSRI, Tailoring, CPI) and Phases 11–22, before any Master Product Completion implementation work.

This audit **does not implement features**. It supersedes priority ordering in older registers where evidence has changed (especially Steps 6.5–7).

## Classification legend

| Code | Meaning |
| --- | --- |
| **A** | Implemented and independently verified (Compose / browser / dedicated report) |
| **B** | Implemented and locally tested (pytest / vitest / unit) |
| **C** | Implemented but insufficiently tested (no journey / device / CI proof) |
| **D** | Partially implemented |
| **E** | Documented / designed but not implemented |
| **F** | Missing |
| **G** | Blocked by external dependency (keys, stores, legal, devices) |

## Platform maturity assessment (honest)

| Domain | Score (0–5) | Notes |
| --- | --- | --- |
| Candidate core journeys (register→discover→apply track) | **3.5** | Screens + APIs exist; browser/native UAT incomplete |
| Resume / intelligence stack | **4.0** | RI/RQ/JSRI/Tailor/CPI versioned + eval suites; device QA thin |
| Job supply / ingestion | **3.0** | Multi-adapter code; continuous ops + inventory SLOs incomplete |
| Matching (`match-1.0`) | **3.5** | Frozen engine + tests; ranking UX / shadow metrics incomplete |
| Autonomous apply | **3.0** | Phase 21/22 + mobile UX; real ATS submit largely gated |
| Employer ATS | **3.5** | Portal + ATS routes; messaging/billing thin; Playwright not continuous |
| Communications | **2.0** | In-app notifications; email gated; no candidate messaging product |
| Payments | **1.0** | QA entitlements only; paywall Restore noop |
| Security / privacy | **3.0** | Auth/refresh/IDOR tested; production secrets/monitoring incomplete |
| Ops / release | **1.5** | Compose lab strong; prod deploy/checklist incomplete |
| **Overall marketplace readiness** | **~2.8 / 5** | Strong lab product; **not** production-ready |

**Verdict:** HireAsian is a **substantial multi-surface lab marketplace** with a differentiated intelligence stack. It is **not** a complete commercially shippable global hiring marketplace until P0 release blockers and marketplace liquidity gaps are closed and independently validated.

## Architecture snapshot (as built)

| Layer | Location | State |
| --- | --- | --- |
| API | `services/api` — 15 v1 routers under `/api/v1` | Live in Compose |
| Schema | Alembic head `20261202_0027` — ~37 tables | Additive |
| Worker | `docker/worker.sh` — outbox, autonomous drain, ingestion tick | Compose |
| Search | Typesense (optional Temporal profile) | Compose |
| Ingestion | `services/ingestion` + API scheduler | Adapters present |
| Candidate | `apps/mobile` Expo | Lab |
| Employer | `apps/web` Next.js | Lab |
| Design | `design/` 78 screens | Source of truth for UI |

### Intelligence products (must remain separate)

| Product | Version | Class |
| --- | --- | --- |
| match-1.0 | frozen | **B** |
| Resume Quality | `rq-2.0.0` | **B** / **C** mobile |
| Resume Intelligence V2 | `ri-v2.1.2` | **B** / **C** device |
| JSRI | `rj-2.0.0` | **B** / **C** browser |
| Tailoring | `tailor-1.0.0` | **B** / **A** Compose smoke |
| Career Potential | `cp-2.0.0` | **B** / **A** Compose smoke |
| Career assistant chat | gateway + UI | **D** (provider/budget) |
| Interview Intelligence | — | **F** (Step 8 / Milestone 2) |

## Domain findings (summary)

### Candidate

- **Onboarding / auth:** **B** — register, login, refresh, email verify & password-reset APIs + tests; email delivery **G** without Resend.
- **Profile / resume:** **B** — upload, facts, builder, RI, export PDF; DOCX export unsupported (known).
- **Discovery:** **B** — swipe, filters, Typesense path; salary-unknown honesty / filter polish **D**.
- **Apply / track:** **B** — prepare, preview, assisted, tracker; Applied integrity depends on confirmation webhook (**G**/**D** without ESP).
- **CPI / JSRI / Tailor:** **B** — APIs + mobile screens; full browser/native journeys **C**.
- **Autonomous apply:** **B** UI + Phase 21/22 tests; production partner submit **D**/**G**.
- **Paywall:** **D** — UI + QA plan API; Restore purchase noop; store IAP **F**/**G**.
- **Interview prep product:** **F**.
- **Messaging:** **F**.

### Employer

- **Org / jobs / ATS / interviews:** **B** — routes + phase tests; continuous Playwright **C**.
- **Talent search:** **D**.
- **Messaging inbox:** **D** (notifications feed, no EmpMessages page).
- **Billing:** **E**/**F** stub.
- **Recruiter AI:** **D** assistant page.

### Platform

- **Ingestion:** Greenhouse/Lever/Ashby/SmartRecruiters/RemoteOK + scraper bridge — **B** package tests; ops health dashboard **D**; inventory SLOs **D**.
- **CI:** `.github/workflows/ci.yml` exists — remote green-on-main **C**/**G** until verified.
- **Payments / push / native UAT / prod monitoring:** **F** or **G**.

## Duplication / architecture notes (do not remove in Milestone 0)

- Legacy `/me/resume-intelligence` (v1) coexists with v2 — keep; do not merge scores.
- Career **chat** tab vs **CPI** screens — complementary; do not replace chat with CPI.
- Ingestion skill lexicon ≠ RI taxonomy — map at read time; do not fork skill SoT.
- `intel-1.0` profile completeness ≠ RQ/CPI — keep labelled separately.
- Agent marketplace design (`6-agent-marketplace-later`) — **do not build** unless asked.

## Evidence sources consulted

- Source: `services/api`, `services/ingestion`, `apps/mobile`, `apps/web`, `docker-compose.yml`
- Step reports: `docs/operations/STEP_6_5_TEST_REPORT.md`, `STEP_7_TEST_REPORT.md`, RI Step 3–5.5, Phase 21–22
- Prior audits: `docs/audit/HIREASIAN_*` (Rezi, remaining work, architecture as-built)
- Design: `design/inventory.json` (78 screens)

## Git working tree note

Repository has **pre-existing uncommitted changes** across mobile, web, API, ingestion, and lockfiles. Milestone 0 **did not** clean, discard, or overwrite unrelated user changes. Implementation milestones must preserve them or integrate carefully.

## Stop gate

**Milestone 0 complete.** Next work requires human approval of the roadmap in:

`docs/roadmap/MASTER_PRODUCT_COMPLETION_ROADMAP.md`
