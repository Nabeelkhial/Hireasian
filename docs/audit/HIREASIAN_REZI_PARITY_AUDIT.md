# HireAsian × Rezi Parity Audit (Post Step 6)

**Mode:** READ ONLY · **Date:** 2026-12-02  
**Scope:** Publicly observable Rezi capabilities vs **current HireAsian code, routes, screens, tests, and prior evidence**  
**Product framing:** HireAsian is a **global** jobs and hiring marketplace for candidates and employers worldwide — not a GCC-only or Pakistan-only product. Corridor liquidity gaps are supply/ops issues, not product identity.

**Non-goals:** Do not clone Rezi. Do not invent Rezi’s internal models or infra. Do not claim HireAsian features from docs alone.

---

## 0. Confidence and method

| Source | Use |
| --- | --- |
| Rezi public site / pricing / docs / blog (rezi.ai, Dec 2026 fetches) | Rezi capability claims |
| HireAsian repo: `apps/mobile`, `apps/web`, `services/api`, `services/ingestion`, tests | Implementation evidence |
| Ops reports (Phase 18–22, RI Steps 5–5.5, JSRI Step 6) | Test / browser / blocked status |
| Prior audit set (`HIREASIAN_*` under `docs/audit/`) | Baseline — **re-verified**; several items are stale |

**Rezi confidence:** Medium — based on marketing/docs pages only; no paid Rezi account used this pass.  
**HireAsian confidence:** High for presence of code/tests; medium for live Compose supply metrics (prior SELECTs not re-run this pass — treat liquidity numbers as **historical unless re-queried**).

---

## 1. Prior research — what changed since the morning audit

| Prior claim (morning audit) | Current verification |
| --- | --- |
| No Resume Intelligence V2 / JSRI | **Stale** — RI v2 (`ri-v2.1.2`) + JSRI (`rj-2.0.0`) shipped Steps 3–6 |
| Autonomous apply: API only, no mobile UX (G004) | **Stale** — `apps/mobile/app/autonomous-apply/{index,consent,queue}.tsx` + Phase 22 reports |
| No CI (G012) | **Partially stale** — `.github/workflows/ci.yml` exists (api pytest, mobile tsc/vitest, web build); **remote green badge not verified this pass** |
| Alembic head `0022` (Phase 22 report) | **Stale** — JSRI migration `20261202_0025` exists in tree |
| ~5.5/10 maturity, weak AI resume polish | Still directionally fair; **intelligence layer improved** but Rezi-style rewrite UX still behind |

Preserve: match-1.0, RI V2, rj-2.0.0, Phase 21/22 autonomous design (consent-gated, anti-fabrication).

---

## 2. Rezi capabilities (publicly verified)

Sources: [rezi.ai](https://www.rezi.ai/), [AI Resume Builder](https://www.rezi.ai/ai-resume-builder), [Pricing](https://www.rezi.ai/pricing), [Job Search](https://www.rezi.ai/tools/job-search), [Chrome Extension](https://www.rezi.ai/rezi-chrome-extension), [What is Rezi](https://www.rezi.ai/posts/what-is-rezi), [AI LLM info](https://www.rezi.ai/ai-llm-info).

### A. Resume creation

| Capability | Public evidence | Assumption risk |
| --- | --- | --- |
| Resume builder (sectioned) | Marketing + “how it works” | Low |
| ATS-friendly templates | Explicit ATS styling claims | Low |
| Import / LinkedIn import | Extension + onboarding claims | Medium (not independently exercised) |
| Rezi Score 1–100 (content/format/optimization/best practices) | Pricing + product pages; “23 metrics” | Low as product claim |
| Real-time content analysis (weak verbs, filler, metrics) | Pricing / comparison posts | Low |
| Export (PDF etc.) | Core builder product | Medium on exact formats |

### B. AI resume intelligence

| Capability | Public evidence | Assumption risk |
| --- | --- | --- |
| AI bullet writer / rewriter | Core product | Low |
| AI summary writer | Product pages | Low |
| Keyword targeting vs pasted JD | Explicit feature | Low |
| Job-specific tailoring | Job search + builder flows | Low |
| Cover letters / resignation letters | “What is Rezi” post | Medium breadth |
| Conversational AI Agent | Product pages | Medium depth |

**Not verified:** Rezi’s model providers, training data, scoring weights, or whether scores predict interviews.

### C. Job discovery

| Capability | Public evidence | Assumption risk |
| --- | --- | --- |
| Large job index (~3M claimed, company/ATS sourced) | Job search tool page | Medium (volume unverified) |
| Search / save / track | Job search + extension | Low |
| “Target resume” per job | Job search page | Low |
| Swipe deck | **Not** prominently claimed | N/A |

### D. Applications

| Capability | Public evidence | Assumption risk |
| --- | --- | --- |
| Chrome autofill (Workday/Greenhouse/Lever…) | Extension pages; **user still submits** | Low |
| Application tracker stages | Job search / extension docs | Low |
| Fully autonomous server-side submit | **Not** clearly claimed as HireAsian-style consent-gated agent | Do not invent |

### E. Career assistance

| Capability | Public evidence | Assumption risk |
| --- | --- | --- |
| Job-specific mock interview | Homepage / extension | Low |
| AI career/resume agent coaching | Product posts | Medium |
| Skills courses / formal L&D | **Not** clearly primary | Do not invent |

### Rezi product shape (summary)

Rezi is primarily an **AI-native resume + job-search operating system for candidates**. Public materials emphasize resume generation, scoring, keyword tailoring, browser autofill, tracking, and interview practice. There is **no public evidence** of a two-sided employer ATS marketplace comparable to HireAsian’s employer portal.

---

## 3. HireAsian implementation (verified against code)

Classification used:

1. Implemented and tested  
2. Implemented but not adequately tested  
3. Partially implemented  
4. Documented but not implemented  
5. Missing  
6. Blocked by external dependencies  

| Feature | Class | Evidence |
| --- | --- | --- |
| Resume upload/parse (PDF/DOCX/MD) | **2** | `resumes.py`, `resume_parse.py`, `test_resume_*`; mobile resume screens; **no** mobile UI unit tests for upload |
| Resume facts review | **1–2** | `review.tsx`, facts API, resume workflow tests |
| Resume builder / templates / preview / PDF | **2** | `builder/templates/preview`, generate/download APIs, download tests |
| ATS optimisation (Rezi-style live rewrite score) | **5 / 3** | Heuristic notes only; **no** Rezi-like real-time rewrite scorer |
| Resume Quality (RQ) | **1** | `resume_intelligence_v2/quality.py`, API, mobile intelligence, pytest + Step 5.5 browser |
| RI V2 skills/evidence/reviews | **1** | Module + `/me/resume-intelligence/v2*`, mobile, Step 5.5 |
| JSRI `rj-2.0.0` | **2** | API + eval + unit; mobile screen **exists**; Step 6 report: UI **not** browser/device tested |
| match-1.0 | **1** | Engine + `/match` + list fit; matching tests; mobile shows fit bars (**does not** call full `/match` explainer on detail) |
| Job ingestion multi-source | **1** | `services/ingestion`, ops sync, ingestion tests |
| Discover swipe + filters API | **1** | discover/swipe/saved + tests |
| Saved jobs | **1** | `saved.tsx`, `test_saved.py` |
| Assisted apply WebView | **1** | apply flows + application tests |
| Application package / cover letter | **2–3** | Package preview shows cover letter; AI tailor quality depends on gateway |
| Application tracker honesty | **2** | Tracker + statuses; email Applied confirmation depends on ESP |
| Autonomous apply (consent/queue) | **1–2** | Phase 21/22 API + **mobile screens**; partner ATS **6** |
| Browser automation apply | **5 / 6** | Stub adapter; CAPTCHA stop by design |
| Career assistant chat | **2 / 6** | Mobile + API + tests; **live LLM** often empty key → offline/deferred |
| Mock interview practice | **5** | No dedicated mock-interview product UI found |
| Employer ATS / jobs / pipeline | **2** | `apps/web/employer/*`, employer tests; **no** web unit suite |
| Interviews | **1–2** | Employer web + candidate interview-status; phase15/16 tests; browser PNGs |
| Analytics (employer) | **2** | Dashboard embed; no dedicated analytics page tests |
| Auth / refresh / export / delete | **1** | auth tests; Phase 20; export UX still weaker on mobile |
| Payments / IAP | **5 / 6** | Paywall + QA entitlements; no RevenueCat/Stripe |
| Push notifications | **5** | Permission screen; no Expo push pipeline |
| CI workflow | **2** | `.github/workflows/ci.yml` present; remote run **not verified this pass** |
| Native device SecureStore / E2E | **6** | Phase 18 / 5.5 / 6: Simulator/`adb` **BLOCKED** |
| Agent marketplace UI | **4/5** | Design later; not built (correctly deferred) |

---

## 4. Feature parity matrix (core)

Maturity /10 is HireAsian-relative. Complexity: S/M/L.

| Rezi capability | Public evidence | HireAsian equivalent | Implementation evidence | Test evidence | Maturity /10 | Gap | Priority | Complexity | Dependencies |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| AI resume builder + rewrite | rezi.ai builder | Builder + facts + optional AI package | Mobile builder; apply tailor | resume tests; AI often deferred | **5** | No Rezi-like generative rewrite loop in builder | P1 | L | Budgeted LLM + anti-fabrication UX |
| Rezi Score / real-time ATS checks | Pricing “23 metrics” | Resume Quality `rq-2.0.0` | RI quality API + mobile | RI pytest + Step 5.5 browser | **7** | Different philosophy (doc quality ≠ ATS keyword game); less real-time editor feedback | P2 | M | UX polish only |
| Keyword targeting vs JD | Keyword Targeting | JSRI + match skills + apply “keywords” hints | `rj-2.0.0`, match-1.0 | JSRI eval + matching tests | **7** | JSRI is evidence-first not keyword stuffing; no one-click keyword insert | P1 | M | Keep honesty rules |
| Job-specific resume versions | Target Resume | Tailor package / facts; JSRI improvements (decision-only) | apply preview; JSRI improvements | partial | **5** | No polished multi-version resume library UX | P1 | L | Facts SoT discipline |
| Large job search index | 3M claim | Ingestion + discover | Compose historically ~1.6k active | ingestion/jobs tests | **5** | Scale/liquidity gap; global mix uneven | P0/P1 | L | Board partnerships + geo |
| Swipe discovery | Not core Rezi | Swipe deck | discover + swipes | swipe/deck tests | **8** | HireAsian ahead on swipe UX | — | — | — |
| Autofill Chrome extension | Extension docs | Assisted WebView + in-platform autonomous | apply + autonomous-apply | Phase 21/22 tests | **6** | No Chrome autofill; external ATS submit blocked | P2 | L | Credentials/policy |
| Application tracker | Tracker claims | Applications tab + honest statuses | tracker.ts | tracker + applications tests | **7** | ESP confirmation / nudges weaker | P2 | M | Email |
| Mock interview | Product pages | Career chat only | career.tsx | phase13 tests | **3** | No JD-specific mock interview | P3 | M | LLM budget |
| Career AI agent | AI Agent pages | Career assistant | `/assistant/chat` | tests; live key often empty | **4** | Presence without reliable live AI | P2 | M | Provider keys + budgets |
| Employer ATS marketplace | **Absent at Rezi** | Full employer portal | `apps/web/employer` | employer pytest; browser UAT PNGs | **7** | HireAsian differentiation; web e2e thin | P2 | M | Web Playwright |
| Consent-gated autonomous apply | Not equivalent | Phase 21/22 | mobile + API | Phase 21/22 tests | **7** | HireAsian ahead on ethics/architecture; partner reach behind | P1 | L | Partner vault |
| Explainable match | Opaque “ATS pass” culture | match-1.0 explanations | engine + `/match` | matching tests | **8** | Mobile underuses full explainer | P2 | S | Wire `/match` on detail |
| Evidence-backed skill graph | Keyword focus | RI evidence + reviews | RI v2 | RI tests + browser | **8** | Differentiation | — | — | — |
| Job↔evidence mapping | Keyword match | JSRI mappings | job_specific_ri | API/eval tests | **7** | Browser QA deferred | P1 | S | Step 6.5 QA |
| Payments | Pro/Lifetime plans | QA entitlements | paywall | entitlements tests | **2** | Cannot monetize honestly | P1 | L | Store accounts |
| LinkedIn import | Extension | Partial/legacy paths | limited | — | **2** | Missing polished import | P3 | M | OAuth |

### Separation of concerns

| Dimension | Verdict |
| --- | --- |
| Feature parity | Behind on generative resume rewrite, mock interview, Chrome autofill, job index scale; ahead on marketplace ATS, explainable match, evidence RI/JSRI, autonomous consent |
| UX parity | Behind Rezi consumer polish; swipe/discover is a strength |
| Intelligence quality | HireAsian stronger on **honesty/explainability**; Rezi stronger on **generative rewrite & keyword targeting UX** |
| Operational maturity | CI file present; remote CI/monitoring/payments/push still weak |
| Marketplace differentiation | HireAsian’s two-sided ATS + autonomous consent is the strategic moat — **do not dilute into pure Rezi clone** |

---

## 5. Capabilities where HireAsian should exceed Rezi

1. **Global two-sided hiring marketplace** with employer verification and ATS.  
2. **Candidate-authorised autonomous applications** with revoke/pause and honest uncertain outcomes.  
3. **Explainable match-1.0** (never hire-probability).  
4. **Resume evidence intelligence** (demonstrated vs claimed) and candidate skill reviews.  
5. **Job-specific evidence mapping (JSRI)** separate from marketplace match and RQ.  
6. **Anti-fabrication** rules in design and APIs.

---

## 6. Independent validation of critical journeys

| Journey | Validated? | Notes |
| --- | --- | --- |
| Upload → facts → RI Quality | **Partial** | API+unit strong; Step 5.5 browser for RI; full upload→RI E2E thin |
| Facts → RQ | **Yes (local/API/browser RI)** | Step 5.5 |
| Job detail → JSRI | **API yes / UI under-tested** | Screen exists; no browser QA in Step 6 |
| Match → discovery | **Yes (code/tests)** | Fit on cards; full `/match` underused |
| Discovery → application | **Code yes** | Assisted path; browser UAT historical |
| Application → tracker | **Code/tests yes** | Device E2E blocked |
| Autonomous consent → submission | **In-platform yes (Phase 22)** | External ATS blocked |
| Employer job → candidate discovery | **Partial** | Supply historically 1 employer job |
| Employer ATS → interview | **Partial** | Code + browser PNGs; no web automated e2e |

**Missing E2E:** Playwright/web e2e; Detox/Maestro device; JSRI browser QA; upload→JSRI single scripted journey.

---

## 7. Final comparison scores (audit opinion)

| Subject | Score /10 | Confidence |
| --- | --- | --- |
| HireAsian overall maturity (global marketplace) | **6.5** | Medium-high (code-heavy; ops/device gaps) |
| Rezi (candidate resume/job OS, public claims) | **8.0** | Medium (marketing-verified only) |
| HireAsian vs Rezi on **resume generative polish** | Behind (~4 vs ~8) | Medium |
| HireAsian vs Rezi on **marketplace / ATS / ethics** | Ahead | High |

**Production:** Not ready (payments, monitoring, partner apply, device UAT, liquidity, remote CI proof).

**Do not start product Step 7** until human review of this audit.
