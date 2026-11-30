# HireAsian Phase 2 Onboarding Implementation Plan

> **For agentic workers:** Use superpowers:executing-plans. Steps use checkbox (`- [ ]`) syntax.

**Goal:** Ship the Welcome screen and onboarding shell (progress + Basics + Method) on Expo, then land on a Discover stub fed by `GET /api/v1/jobs`.

**Architecture:** Expo Router routes `/welcome`, `/onboarding/[step]`, `/(tabs)/discover`. Local Zustand store for draft answers. Validation pure functions in `packages/` or `apps/mobile/lib` with Vitest/Jest. UI tokens from `@hireasian/tokens`. Match `design/screens/1-candidate/Onboarding.dc.html` spacing/colors/copy for Welcome + Basics.

**Tech Stack:** Expo Router, Zustand, TypeScript, `@hireasian/tokens`

**Spec:** `docs/superpowers/specs/2026-12-01-hireasian-mvp-design.md`  
**Design:** `design/screens/1-candidate/Onboarding.dc.html`, `design/handoff.md` onboarding table

## Global Constraints

- Tokens only — no hard-coded brand hex outside token imports.
- Continue disabled until required fields valid; label names what’s missing.
- `prefers-reduced-motion` / RN reduced motion: skip welcome card loop animation.
- Do not implement employer portal or agent marketplace.
- Auth providers are UI stubs (Google/Apple/email → continue into onboarding).

## Review Focus

- Invalid email keeps Continue disabled with label `Add a valid email to continue` — Task 2.
- Empty first/last/country → Continue names the first missing field — Task 2.
- Welcome “Get started” navigates to onboarding step 1 — Task 3.
- Discover stub shows jobs from API or empty/error state — Task 4.

## File map

| Path | Responsibility |
| --- | --- |
| `apps/mobile/lib/onboarding/validation.ts` | Email + basics completeness |
| `apps/mobile/stores/onboarding.ts` | Draft state |
| `apps/mobile/components/ui/Button.tsx` | Primary/secondary |
| `apps/mobile/app/welcome.tsx` | Welcome |
| `apps/mobile/app/onboarding/[step].tsx` | Steps |
| `apps/mobile/app/(tabs)/discover.tsx` | Jobs list stub |
| `apps/mobile/app/_layout.tsx` | Register routes; start at welcome |

---

### Task 1: Basics validation (TDD)

**Files:** Create `apps/mobile/lib/onboarding/validation.ts`, `validation.test.ts`

**Interfaces:**
- `isValidEmail(email: string): boolean`
- `basicsContinueLabel(input: { first: string; last: string; email: string; country: string; consents: boolean }): string | null` — `null` when ready; else exact missing copy

- [ ] Write failing tests for email + missing first name / email / country / consents
- [ ] Implement; green; commit `feat(mobile): onboarding basics validation`

### Task 2: Button + onboarding store

- [ ] `Button` primary (ink/jade) / secondary using tokens; 56px / 52px heights
- [ ] Zustand store for basics fields + step index
- [ ] Commit `feat(mobile): Button and onboarding store`

### Task 3: Welcome + onboarding UI

- [ ] `welcome.tsx` matching design copy/layout (logo, headline, CTAs, language select)
- [ ] `onboarding/[step].tsx` with 5-segment progress, Back, Basics form, Method choice
- [ ] After Method, navigate to Discover (steps 3–12 stubbed as “Coming next” skip for this cut — Ruling documented)
- [ ] Commit `feat(mobile): Welcome and Basics/Method onboarding`

### Task 4: Discover stub + routing

- [ ] Fetch `EXPO_PUBLIC_API_URL/api/v1/jobs` (default `http://localhost:8000`)
- [ ] Loading / empty / error + retry
- [ ] Root layout: initial route `welcome`; tabs include Discover
- [ ] Commit `feat(mobile): Discover stub from jobs API`

### Task 5: Docs

- [ ] README mobile onboarding notes; commit

## Self-review

- Full 12 steps deferred after Method by explicit Ruling (ship shell + validation first).
- Disabled Continue copy pinned to handoff phrasing.
