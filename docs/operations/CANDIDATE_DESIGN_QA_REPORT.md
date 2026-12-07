# Candidate design & interaction QA report

**Date:** 2026-12-03  
**Scope:** Candidate mobile design system, motion, a11y, theme. Employer redesign out of scope.  
**Mobbin:** Available for pattern research; not required for this baseline (existing Mobbin synthesis + handoff already guide Discover/onboarding/paywall). Re-query Mobbin when implementing dark-theme or paywall polish tickets.

---

## Design system

| Area | Status |
| --- | --- |
| Tokens (`@hireasian/tokens`) | Present — light/dark color maps, radii, motion |
| Typography | Space Grotesk headings; Inter body; min 12px rule in design |
| Shared primitives | Button, DataState, MatchPill, ScoreRing themed |
| Spacing / 390 frame | Largely followed; tablet unvalidated |

---

## Theme

| Status | Routes |
| --- | --- |
| Themed | Welcome, onboarding, Discover, tab/stack shells, purchased, some primitives |
| Light-locked | Majority of tabs/stack screens (~39/45 at audit) |

**QA:** Dark mode is **not** product-complete. Do not market “full dark mode” until tab surfaces (Today, Applications, Saved, Career, Profile, Settings, Job, Apply, Paywall, Notifications) use `useThemeColors`.

---

## Motion & gestures

| Surface | Quality | Notes |
| --- | --- | --- |
| Discover swipe | Strong | Springs, PRIORITY stamp, button twins, reduced motion |
| Welcome deck | Good | Gyro + reduced motion |
| EnterUp lists | Adequate | Used widely |
| Tracker / Saved / Paywall | Thin | Mostly static |
| AI processing | Partial | BrandLoader / analyzing flags; not design-spec cinematic |

Rule: motion must communicate state — swipe feedback does; decorative motion elsewhere is sparse (good).

---

## Interaction QA (Phase 11 checklist)

| Check | Status |
| --- | --- |
| Buttons have destinations or disabled reasons | Partial — apply/onboarding strong |
| Swipe actions have button twins | Pass (Discover) |
| Apply never from swipe alone | Pass |
| AI accept/reject where suggestions exist | Partial — RI yes; apply checklist toggles |
| Entitlement features muted when unavailable | Partial — meter + paywall |
| Reduced motion respected | Partial — deck/welcome yes; not universal |
| No fabricated facts | Pass in reviewed copy |

---

## Visual / design inventory deltas

- Design onboarding still 12-step screenshots; product is 4-step — update design or accept intentional momentum cut.  
- SPaymentFailed has design, no mobile screen.  
- CSubscription compare vs single paywall — paywall lists three plans; dedicated compare screen not separate.

---

## Recommended design tickets (candidate-only)

1. Dark theme sweep on remaining routes (tokens only — no new palette).  
2. Align empty/error components to `DataState` (Saved, Notifications).  
3. Paywall + purchased visual parity with `CPaywall` / `CPurchased` screenshots.  
4. Optional Mobbin refresh for notification inbox density + paywall restore patterns when implementing P1 billing UX.

---

## Addendum — Dark mode + motion + Phase 11 (2026-12-03)

### Theme
- **All** candidate route screens (excl. `+html`) now use `useThemeColors` / `useThemedStyles`.
- Vitest `lib/theme/themeAudit.test.ts` guards against `#fff` / `#ffffff` / `#f8fafc` regressions and missing theme hooks.
- Shared: `BrandLoader`, `JobListRow`, `LogoMark`, `SegmentedControl` themed.

### Motion
| Surface | Update |
| --- | --- |
| Applications List↔Pipeline | Sliding spring indicator (`SPRING_SNAP`) + EnterUp stagger; reduced-motion safe |
| Saved filters / remove | Layout transitions + Undo toast |
| Paywall plan cards | Spring selection highlight |
| Purchased | Animated checkmark (instant if reduced motion) |
| Notifications unread | Fade/mark-read Reanimated transition |
| Career thinking bubble | Loading indicator with reduced-motion fallback where applicable |

### Phase 11 checklist (design QA)
- [x] Primary tabs themed (Today/Discover already; Applications/Saved/Career/Profile done)
- [x] Paywall + purchased + payment-failed
- [x] Settings export share + notifications honesty
- [x] Edge routes themed
- [x] Deep hubs themed
- [ ] Real-device Dark Mode visual pass — **Not run**
- [ ] Contrast spot-check on device (≥4.5:1) — **Not run** (tokens designed for both modes; unverified on hardware)
