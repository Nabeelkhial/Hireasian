# Product completeness matrix — HireAsian

**Date:** 2026-12-03  
**Legend:** Done · Partial · Missing · Deferred · N/A · Backend-needed

States expected on every data screen: **Loading · Empty · Error · Retry** (+ Disabled / Validation / Confirm where interactive).

---

## Candidate — mobile / web

| Surface | UI | States | Motion | AI honesty | Notes |
| --- | --- | --- | --- | --- | --- |
| Splash / Welcome | Done | Done | Partial | N/A | Brand beat |
| Auth / Email / OTP | Done | Partial | Partial | N/A | Airbnb-grade sheet polish |
| Onboarding steps | Done | Partial | Missing | N/A | Progressive; skip to Discover |
| Resume upload | Done | Done | Partial | Partial | Parsing feedback |
| Resume Intelligence Studio | Partial | Done | Partial | Done | Studio pipeline + accept/reject skills |
| Candidate Today home | Done | Done | Partial | Partial | Single next-action composition |
| Discover swipe | Done | Done | Done | Partial | Velocity spring + button twins |
| Job detail | Done | Done | Partial | N/A | |
| Match explain | Done | Partial | Partial | Done (policy) | No hire % |
| Apply confirm | Done | Done | Partial | N/A | Applied integrity |
| Tracker | Done | Done | Missing | N/A | |
| Saved | Done | Done | Missing | N/A | |
| Notifications | Partial | Partial | Missing | N/A | |
| Profile | Done | Partial | Missing | N/A | Completeness meter |
| Settings | Partial | Partial | N/A | N/A | Audit dead controls |
| Paywall | Partial | Partial | Missing | Partial | $30 qtr / $99 yr localized; honesty |
| Tailor / JSRI | Partial | Partial | Missing | Partial | Wire existing APIs |
| Interview prep | Partial | Missing | Missing | Backend-needed if gaps | Only ship real |
| Cover letter assist | Partial | Missing | Missing | Backend-needed if gaps | Editable output |
| Offline / retry | Partial | Partial | N/A | N/A | Completeness pass |

## Employer — web

| Surface | UI | States | Motion | Density | Notes |
| --- | --- | --- | --- | --- | --- |
| Landing / onboarding | Done | Partial | Missing | OK | |
| Verification | Done | Partial | Missing | OK | Progress in chrome |
| Dashboard | Partial | Partial | Missing | Weak | Pipeline-first |
| Jobs list / create | Done | Done | Missing | OK | |
| Job detail | Done | Done | Missing | OK | |
| Candidates / profile | Done | Partial | Missing | Partial | |
| Pipeline / ATS | Partial | Partial | Missing | Weak | folk/Twenty bar |
| Analytics | Partial | Partial | Missing | Weak | Charts motion |
| Team / settings | Partial | Partial | N/A | OK | |
| Billing | Partial | Partial | Missing | OK | No fake discounts |
| Notifications | Partial | Missing | Missing | OK | |

## Marketing / public

| Surface | UI | Notes |
| --- | --- | --- |
| Marketing dual CTA | Done | Hierarchy polish |
| Pricing pages | Partial | Wellfound/Jack&Jill lessons |
| Legal / trust | Done | Keep consent clear |

## Explicitly deferred

| Surface | Status |
| --- | --- |
| `6-agent-marketplace-later` | Deferred (design rule) |
| Production billing activation | Deferred (ops) |
| Native store IAP live | External blocker |

---

## Interaction completeness checklist (Phase 11)

- [ ] Every visible button/link has a destination or intentional disabled reason  
- [ ] Primary disabled copy states what’s missing  
- [ ] Swipe actions have equivalent buttons  
- [ ] Apply never fires from swipe alone  
- [ ] AI panels: accept / reject / undo where suggestions exist  
- [ ] No fabricated candidate facts  
- [ ] Entitlement-gated features muted when unavailable  
- [ ] Reduced-motion respected  

---

## Backend-needed register

| Feature UX desire | Existing capability? | Action |
| --- | --- | --- |
| RI Studio dual-pane | RI APIs yes | Frontend Studio |
| Match explanations | Match-1.0 yes | UI elevation |
| Job tailor | Tailor/JSRI yes | UX polish |
| Streaming AI chat | Partial | Only if endpoint streams |
| Interview prep content | Verify APIs | Hide if absent |
| Live IAP | Architecture yes | Do not activate prod |
