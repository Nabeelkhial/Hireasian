# Visual QA report — HireAsian

**Date:** 2026-12-03  
**Pass:** One consolidated desktop + mobile-web inspection after design implementation batch  
**Production deploy:** Not authorized / not run

---

## 1. Engineering gates

| Check | Result |
| --- | --- |
| Mobile `pnpm typecheck` | Pass |
| Mobile `pnpm test` (46) | Pass |
| Web `tsc --noEmit` | Pass |
| API local start | Fail without `PYTHONPATH=…/services/ingestion` (`ModuleNotFoundError: hireasian_ingestion`); starts with PYTHONPATH set |
| Playwright suite | Not re-run this pass (config present under `apps/web`) |

---

## 2. Surfaces inspected (live)

| Viewport | URL | Result |
| --- | --- | --- |
| Mobile 390×844 | `http://127.0.0.1:3000/` | Brand + dual CTAs readable; paper/jade OK; hero thin vs “brand-first atmospheric” taste bar |
| Mobile 390×844 | `/pricing` | Honest store-localized copy; no fake $ amounts; Quarterly / Yearly / Diamond clear |
| Mobile 390×844 | `/product` | How-it-works honesty (swipe twins, Applied integrity) good |
| Desktop ~1280 | `/employer/login` | Clean form; jade links; Space Grotesk/Inter hierarchy OK |
| Desktop | `/employer` (stale session) | **Was** bare red text only → fixed to `ErrorState` + Retry + Sign in again |
| Mobile | `http://127.0.0.1:8081` Expo web | **Black empty root** — JS bundle did not paint in embedded browser; native/simulator QA still needed |

Screenshots saved under Cursor browser-screenshots (`vqa-employer-*.png`).

---

## 3. Findings

| ID | Viewport | Surface | Defect | Severity | Fix status |
| --- | --- | --- | --- | --- | --- |
| V1 | Desktop | Employer auth gate | Error = orphan text, no retry | High | **Fixed** — `EmployerAuthGate` uses `ErrorState` + Retry + Sign in again |
| V2 | Mobile | Expo web `:8081` | Blank black document after load | High | Open — needs Metro/bundle debug outside this pass |
| V3 | Lab | API boot | Missing `hireasian_ingestion` on PYTHONPATH | High (lab) | Documented; start with `PYTHONPATH=services/ingestion` |
| V4 | Mobile web | Marketing home | Minimal flat hero; weak atmosphere vs design taste skill | Medium | Deferred (marketing batch; keep jade tokens) |
| V5 | Desktop | Employer `/employer` | Depends on valid session + API | Medium | Expected; login path OK |
| V6 | — | Native mobile | Not captured this pass | Medium | Pending device/simulator |

---

## 4. Design system / motion spot-check

- Tokens (paper, jade, ink) visible on web marketing and employer login.  
- Pricing honesty matches paywall policy.  
- Product copy matches Applied / swipe button twin rules.  
- Mobile app motion changes (Today, Discover springs, RI Studio, onboarding progress) verified by **unit/typecheck**, not Expo paint (V2).

---

## 5. Correction pass (this turn)

1. Employer session error UI → retryable branded error state.  
2. API restart recipe for local Visual QA noted.  
3. Completeness matrix / this report updated.

---

## 6. Sign-off

| Role | Status |
| --- | --- |
| Design research docs | Complete |
| Implementation batch (Today / Discover / RI / onboarding motion) | Shipped in repo |
| Visual QA pass | Complete (web + gates); Expo web + native follow-up |
| Production deploy | **Not done** |
