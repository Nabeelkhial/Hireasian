# HireAsian Post–Step 6 Roadmap & Final Audit Report

**Date:** 2026-12-02 · **READ ONLY**  
**Companions:**  
- [`HIREASIAN_REZI_PARITY_AUDIT.md`](./HIREASIAN_REZI_PARITY_AUDIT.md)  
- [`HIREASIAN_FEATURE_COMPLETION_MATRIX.md`](./HIREASIAN_FEATURE_COMPLETION_MATRIX.md)  
- [`HIREASIAN_REMAINING_WORK_REGISTER.md`](./HIREASIAN_REMAINING_WORK_REGISTER.md)  

**Stop condition:** Produce audit only. **Do not begin product Step 7** until human review.

HireAsian = **global** jobs & hiring marketplace (candidates + employers worldwide).

---

## Recommended implementation order

### Phase A — Release honesty (P0)

1. R003 Remote CI proof  
2. R004 Payments honesty (implement or strip)  
3. R002 Applied email confirmation integrity  
4. R001 Monitoring / secrets / support  

### Phase B — Intelligence & candidate trust (P1)

1. R010 JSRI browser QA (Step 6.5-style) — **do not rebuild JSRI**  
2. R011 Surface full match-1.0 explainer on job detail (keep separate from JSRI)  
3. R015 Autonomous auth enqueue hardening  
4. R012 Honest generative rewrite **inside existing builder/facts** (approval-gated)  
5. R013 Discover filters + salary-unknown UX  
6. R016 Tracker confirmation nudges  

### Phase C — Marketplace & employer (P2)

1. R014 / R020 Global supply + verified employers (GTM parallel)  
2. R021 Web Playwright smoke in CI  
3. R023 Salary enrichment quality  
4. R022 One credentialed partner ATS submit (feature-flagged)  
5. R024 Push  

### Phase D — Differentiation AI (P3)

1. R030 Budgeted live career assistant  
2. R032 Cover letter approval UX  
3. R031 Mock interview (only after R030 stable)  
4. R033 Shadow match metrics  

### Phase E — Device & polish (P4)

1. R040 Native device UAT  
2. R041 Settings/export cleanup  
3. R042 Docs sync  

---

# Final report (audit Step 8)

## 1. Current HireAsian maturity /10

**6.5 / 10** (global marketplace product)

| Strength | Weight |
| --- | --- |
| Real candidate mobile loop + employer ATS | High |
| match-1.0 explainability + RI/JSRI honesty stack | High |
| Consent-gated autonomous apply (in-platform) | Medium-high |
| Gaps: payments, device E2E, partner apply, supply, generative polish | Pulls score down |

Morning audit ~5.5 is **too low post Steps 5–6 and Phase 22 mobile autonomous UX**, but **not** Rezi-polish or production-ready.

## 2. Rezi maturity comparison (confidence-limited)

**~8.0 / 10** as a **candidate resume + job-search OS**, based on **public marketing/docs only** (no paid account, no reverse-engineering).

Limitations: feature depth, reliability, and scoring efficacy unverified. Rezi is **not** scored as a two-sided marketplace.

## 3. Features where HireAsian is ahead

- Two-sided **employer ATS** + verification ops  
- **Consent-gated autonomous apply** with pause/revoke and uncertain outcomes  
- **Explainable match-1.0** (anti hire-probability)  
- **Resume evidence graph** (demonstrated vs claimed) + candidate skill reviews  
- **JSRI** requirement↔evidence mapping separate from match and RQ  
- **Swipe discovery** as a first-class mobile experience  
- Explicit **anti-fabrication** product rules  

## 4. Features where HireAsian is behind

- Generative AI **bullet/summary rewrite** UX in the builder  
- Real-time **ATS content analysis** while typing  
- **Keyword targeting** one-click insert workflows  
- **Job index scale** and consumer job-search polish  
- **Chrome autofill** across external ATS forms  
- **Mock interview** practice  
- Monetisation / pricing productisation  
- Consumer brand polish and always-on AI coach feel  

## 5. Critical missing capabilities

1. Production ops (monitoring, secrets, support)  
2. Honest payments or removal of paywall  
3. Applied confirmation via verified email path  
4. Remote CI proof  
5. Partner ATS credentials for external autonomous submit  
6. Native device validation  
7. Generative resume rewrite with approval (Rezi expectation)  
8. Sustained **global** job/employer liquidity  

## 6. Remaining implementation phases

See order above (A→E). Map to register IDs R001–R045.

**Explicit:** Next engineering phase after approval is **not** “clone Rezi.” Prefer **JSRI QA + match UI wiring + release honesty**, then optional budgeted AI rewrite.

## 7. Production blockers

| Blocker | Register |
| --- | --- |
| No verified production ops posture | R001 |
| Paywall without real billing | R004 |
| Applied confirmation integrity | R002 |
| Unproven remote CI | R003 |
| External autonomous overclaim risk | R022 gated |
| Device session/apply unknown | R040 |
| Marketplace liquidity for go-to-market claims | R014/R020 |

## 8. Testing gaps

| Gap | Severity |
| --- | --- |
| JSRI mobile **browser** QA | P1 |
| Web **Playwright** employer e2e | P2 |
| Native **simulator/device** E2E (Phase 18+) | P1 for mobile release |
| End-to-end scripted: upload→facts→RQ→JSRI→apply→tracker | P1 |
| Live LLM path integration (when keys enabled) | P2 |
| Production match shadow metrics | P3 |
| Zero `apps/web` unit tests | P2 |

## 9. Recommended implementation order

**A (P0 honesty) → B (P1 intelligence/UX trust) → C (P2 marketplace) → D (P3 AI) → E (P4 device/polish).**

Shortest path to “credible Rezi-competitive candidate experience” **without abandoning marketplace DNA**:

1. Assisted excellence + tracker honesty  
2. JSRI + match explainer UX finish  
3. Approval-gated rewrite in existing resume flows  
4. In-platform autonomous hardening  
5. Budgeted AI coach  
6. One partner adapter only when authorised  

## 10. What should NOT be built (duplicates / anti-goals)

| Do not build | Why |
| --- | --- |
| Second match score that replaces match-1.0 | Freeze + already explainable |
| Second resume quality that collapses into hireability | Violates RQ design |
| Parallel “ATS keyword score” that encourages stuffing | Conflicts with JSRI/RQ honesty |
| Re-implement RI or JSRI engines | Already `ri-v2.1.2` / `rj-2.0.0` |
| Re-implement autonomous consent model | Phase 21/22 complete for in-platform |
| Agent marketplace UI (design area 6) | Explicitly deferred |
| Universal auto-apply to all Greenhouse jobs | Policy + credentials + ethics |
| CAPTCHA-bypass browser bots | Forbidden |
| GCC-only product fork | HireAsian is global; corridor is GTM slice |
| Chrome extension before assisted/autonomous excellence | Higher ROI finishing existing surfaces |

---

## Audit trail

- Prior docs re-read: Rezi benchmark, current-state audit, gap register, roadmap, RI/JSRI ops reports, Phase 21/22.  
- Code verified via tree inspection (mobile, web, API, ingestion, CI, tests).  
- Rezi claims from public rezi.ai pages (2026-12-02).  
- No application code, schemas, env, packages, migrations, rebuilds, or production changes made in this audit.

**Awaiting human review before any Step 7 implementation.**
