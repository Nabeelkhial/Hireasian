# HireAsian Feature Completion Matrix (Post Step 6)

**Date:** 2026-12-02 · **READ ONLY**  
**Class:** 1 Implemented+tested · 2 Implemented under-tested · 3 Partial · 4 Docs-only · 5 Missing · 6 Blocked external  

Global marketplace framing — not GCC-only.

---

## Candidate — Resume

| Feature | Class | UI | API | Tests | Notes |
| --- | --- | --- | --- | --- | --- |
| Upload PDF/DOCX/MD | 2 | Mobile resume | `POST /resumes` | `test_resume_*` | No mobile UI unit tests |
| Parse → facts | 2 | review | facts APIs | resume workflow | Layout-aware parse limited |
| Confirm facts / ready gate | 1–2 | review | resumes | mandatory tests | |
| Templates + builder | 2 | templates/builder | from-template | partial | |
| Preview / PDF export | 2 | preview | download/preview | download tests | |
| Rezi-like live ATS rewrite score | 5 | — | — | — | Do not fake; RQ is different |
| Resume Quality RQ | 1 | intelligence | RI `/quality` | RI pytest + Step 5.5 browser | |
| RI skill evidence + reviews | 1 | intelligence | `/skills/review` | RI + mobile unit | |
| Generative bullet rewrite in builder | 5/6 | — | AI gateway optional | — | Live AI often deferred |
| Multi-version resume library | 3 | tailor package | applications package | partial | |
| LinkedIn import | 5/3 | — | limited | — | |

## Candidate — Intelligence vs jobs

| Feature | Class | UI | API | Tests | Notes |
| --- | --- | --- | --- | --- | --- |
| match-1.0 fit on discover/detail | 1 | FitBars | jobs list fit | matching/fit tests | Full `/match` underused on detail |
| JSRI analyse for job | 2 | `job/resume-analysis/[id]` | `/resume-analysis/v2*` | JSRI pytest + eval; UI not browser-tested | |
| Keyword stuffing recommendations | 5 | — | — | — | Intentionally not built |
| Evidence-based improvements | 2 | JSRI improvements | decision API | unit | Decisions don’t mutate facts |

## Candidate — Discovery & apply

| Feature | Class | UI | API | Tests | Notes |
| --- | --- | --- | --- | --- | --- |
| Swipe discover | 1 | discover | jobs/swipes | swipe + deck | |
| Saved jobs | 1 | saved | `/saved` | test_saved | |
| Search/filter UX polish | 3 | filters component | jobs filters | jobs filter tests | UI polish gap |
| Assisted apply | 1 | apply/* | applications | test_applications | |
| Application tracker | 1–2 | applications | applications | tracker tests | ESP confirm weak |
| Autonomous consent/queue | 1–2 | autonomous-apply/* | autonomous_apply | Phase 21/22 | Partner ATS blocked |
| Chrome autofill extension | 5 | — | — | — | |
| Browser form automation | 5/6 | stub | browser adapter | — | CAPTCHA stop |

## Candidate — Career

| Feature | Class | UI | API | Tests | Notes |
| --- | --- | --- | --- | --- | --- |
| Career chat assistant | 2/6 | career tab | `/assistant/chat` | phase13/14 | Live LLM key often empty |
| Mock interview by JD | 5 | — | — | — | Rezi parity gap |
| Skills courses | 5 | — | — | — | Out of scope near-term |

## Employer / marketplace

| Feature | Class | UI | API | Tests | Notes |
| --- | --- | --- | --- | --- | --- |
| Employer register/login | 2 | web employer | employer auth | employer tests | No web unit suite |
| Publish jobs | 2 | employer jobs | employer jobs | phase9/10 | Liquidity historically thin |
| ATS pipeline | 2 | ats pages | ATS APIs | employer tests + browser PNGs | |
| Interviews | 1–2 | interviews page | interviews | phase15/16 | |
| Analytics dashboard | 2 | embedded dashboard | analytics | thin | |
| Talent search | 2 | talent page | talent APIs | partial | |
| Candidate web app | 5 | — | — | — | Mobile-first candidate |

## Platform

| Feature | Class | Evidence | Notes |
| --- | --- | --- | --- |
| Multi-ATS ingestion | 1 | ingestion service + tests | Ashby/SR boards may be unused |
| Auth refresh concurrency | 1 | Phase 20 + tests | |
| Account export/delete | 1–2 | settings + auth | Export UX polish |
| CI workflow | 2 | `.github/workflows/ci.yml` | Remote green unverified |
| Payments | 5/6 | paywall QA | |
| Push | 5 | permission only | |
| Native device E2E | 6 | Phase 18 | simctl/adb missing |
| Agent marketplace UI | 4/5 | design later | Do not build yet |

---

## Maturity by layer (HireAsian)

| Layer | /10 | Comment |
| --- | --- | --- |
| Candidate core loop (assisted) | 7 | Code-complete; device E2E blocked |
| Resume intelligence (RQ/RI/JSRI) | 7.5 | Strong honesty; generative polish behind Rezi |
| Matching | 7.5 | Explainable; production metrics thin |
| Autonomous apply | 6.5 | UX+API for in-platform; partners blocked |
| Employer ATS | 6.5 | Real portal; web e2e thin; supply thin |
| Ops / CI / payments / push | 3.5 | Workflow file helps; monetisation/monitoring weak |
