# HireAsian Remaining Work Register (Post Step 6)

**Date:** 2026-12-02 · **READ ONLY**  
**Supersedes priorities in** `HIREASIAN_GAP_REGISTER.md` **where noted** (that register predated RI V2, JSRI, autonomous mobile UX, and CI workflow).

Severity: **P0** release/security/integrity · **P1** core experience/intelligence · **P2** marketplace/employer · **P3** advanced AI · **P4** polish  

---

## Stale gaps (do not re-implement)

| Old ID | Status | Reason |
| --- | --- | --- |
| G004 Autonomous mobile UX | **Closed / reduced** | Screens shipped Phase 22 |
| “No RI / JSRI” | **Closed** | Steps 3–6 |
| G012 “No CI workflows” | **Reduced** | `.github/workflows/ci.yml` exists; remote proof still open |

**Do not rebuild:** match-1.0, RI v2 engine, JSRI engine, Phase 21/22 consent model, employer ATS core, swipe discover.

---

## P0 — Critical correctness, security, release blockers

| ID | Item | Why it matters | Existing | Missing | Dependencies | Acceptance | Tests | Blocks prod? |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| R001 | Production secrets, monitoring, backups, support owner | Blind outages / unsafe deploy | Compose lab | APM, runbooks, secret rotation | Ops | Documented staging→prod checklist green | Smoke + on-call drill | **Yes** |
| R002 | Applied integrity via email confirmation | Fake Applied erodes trust | Webhook stubs | ESP ownership + idempotency + secret binding | Resend/domain | Forged webhook rejected; confirm path works | Webhook integration tests | **Yes** for “Applied” claims |
| R003 | Remote CI green on `main` | Regressions otherwise silent | `ci.yml` | Verified Actions run on remote | GitHub | Badge green on latest main | Workflow itself | **Yes** for release claims |
| R004 | Honest payments or remove paywall claims | False monetisation | QA entitlements | Store IAP/Stripe **or** disable paid CTAs in prod builds | App store | No unpaid “subscribe” that does nothing | Entitlement e2e | **Yes** if paywall shown |

---

## P1 — Core candidate experience and intelligence

| ID | Item | Why | Existing | Missing | Deps | Acceptance | Tests | Blocks prod? |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| R010 | JSRI browser QA + journey hardening | Step 6 UI unproven in browser | Screen + API | Step 6.5-style browser UAT | Expo web | Journey job detail→JSRI→evidence→improvement decision | Browser evidence pack | No (but blocks “complete” claim) |
| R011 | Wire full match explainer on job detail | Users only see bars | `/match` API | Detail UI section using `/match` without collapsing into JSRI/RQ | — | match-1.0 block labelled separate from JSRI | Mobile + API contract test | No |
| R012 | Resume builder generative polish (honest) | Rezi gap | Builder + optional AI package | In-editor rewrite with **candidate approval**, no invented metrics | LLM budget | Accept/edit/reject before facts change | AI gateway + resume tests | No |
| R013 | Discover filter UX + salary-unknown honesty | Job intel UX | Filters API | Polished filter sheet; never treat missing salary as fit | — | Unknown salary not scored as match | UI + matching regression | No |
| R014 | Global job supply / geo enrichment | Marketplace viability | Ingestion | Broader boards + geo quality worldwide (not only one corridor) | Partnerships | Active inventory + geo coverage SLOs | Ingestion ops metrics | Soft blocker for GTM |
| R015 | Autonomous enqueue auth footgun | Wrong/missed enqueue | Phase 22 | Require Bearer consistently for autonomous paths | Auth | No device-id-only enqueue | Phase 21/22 regression | Yes for autonomous prod |
| R016 | Application confirmation nudges | Tracker completeness | Honest statuses | 7-day unconfirmed nudge | Notifications | Nudge without auto-Applied | Tracker tests | No |

---

## P2 — Marketplace liquidity and employer functionality

| ID | Item | Why | Existing | Missing | Deps | Acceptance | Tests | Blocks prod? |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| R020 | Employer-owned job supply | Two-sided marketplace | Employer portal | Real verified orgs publishing | Ops/sales | N verified orgs, M active employer jobs | Ops SQL + employer e2e | Soft |
| R021 | Web Playwright smoke | Employer portal fragile | Browser PNGs historical | Automated login→publish→ATS | CI | Smoke in CI | Playwright | No |
| R022 | Partner ATS submit (one board) | External auto-apply reach | Adapters + auth_missing | Credential vault + authorised sandbox | Legal | One board end-to-end with consent | Adapter integration | No (feature-flagged) |
| R023 | Salary extraction quality | Match/filter usefulness | Enrichment heuristics | Better compensation parsing | Adapters | Lower missing-salary rate with honesty when unknown | Enrichment tests | No |
| R024 | Push notifications | Retention | Permission UI | Expo push pipeline | APNs/FCM | Opt-in delivery | Push integration | No |

---

## P3 — Advanced AI and differentiation

| ID | Item | Why | Existing | Missing | Deps | Acceptance | Tests | Blocks prod? |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| R030 | Budgeted live career assistant | AI presence | Chat UI + gateway | Stable provider + budgets + logging | Keys | Latency/cost SLOs; no apply lies | phase13/14 + meter tests | No |
| R031 | JD-specific mock interview | Rezi parity | Career chat | Dedicated interview practice flow | LLM | Questions from resume+JD; no guarantee claims | New tests | No |
| R032 | Cover letter quality with approval | Apply package depth | Package field | Structured approve/edit | LLM | Never silent invent | Apply tests | No |
| R033 | Shadow match metrics in prod | Matching maturity | Offline eval | Logged shadow metrics; never hire-probability | Analytics | Dashboard for ops | Metric pipeline | No |

---

## P4 — Polish and longer-term

| ID | Item | Why | Existing | Missing | Notes |
| --- | --- | --- | --- | --- | --- |
| R040 | Native device UAT (SecureStore, apply, RI, JSRI) | Phase 18/5.5/6 blocked | Expo web QA | Xcode/Android tooling | Device requirement |
| R041 | Settings dead toggles / export share | Trust | settings.tsx | Persist or remove; finish export | |
| R042 | Docs/README as-built sync | Operator clarity | Many ops docs | Canonical README | |
| R043 | Ashby/SR board registration | Dead adapter surface | Adapter code | Only after probe | |
| R044 | Agent marketplace UI | Explicit non-goal | Design later | Do **not** build | Per design rules |
| R045 | Chrome autofill extension | Rezi parity | Assisted WebView | New product surface | Prefer deepen autonomous/assisted first |

---

## Acceptance themes (cross-cutting)

- Never collapse RQ / match-1.0 / JSRI into one score.  
- Never mark Applied without confirmation path.  
- Never invent metrics/skills.  
- Never claim universal auto-apply.  
- Prefer finishing existing surfaces over new parallel products.
