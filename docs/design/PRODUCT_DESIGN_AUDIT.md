# Product design audit — HireAsian (Phase 1)

**Date:** 2026-12-03  
**Inputs:** `design/inventory.json` (78 screens), `design/handoff.md`, `design/tokens/`, Expo routes (`apps/mobile/app`), web employer/public routes, Mobbin library, Rezi analysis.  
**Rule:** No major UI implementation before this audit (satisfied).

---

## 1. Journey maps

### Candidate (mobile-first)

```
Welcome → Auth → Onboarding prefs → Resume upload/RI
  → Discover (swipe) → Job detail / Match explain
  → Save | Pass | Apply (confirm) → Tracker
  → Resume Studio / Tailor → Paywall (optional)
  → Profile / Settings / Notifications
```

**Designed (handoff):** Welcome, Email, Verify, Role, Experience, Work mode, Locations, Salary, Skills, Resume Upload, Parsing, Questions, Preferences, Discover (+ edge cases), Job detail, Match, Apply, Tracker, Saved, Profile, Paywall, Settings, Notifications, Report.

**Risks:** Optional fields blocking Discover; swipe without button twins regression; Applied without confirmation; paywall claiming unshipped features.

### Employer (web-first)

```
EmpLanding → EmpOnboarding → EmpVerify → EmpDashboard
  → EmpJobs → EmpJobNew / EmpJobDetail
  → EmpCandidates / EmpCandidate → EmpPipeline
  → EmpAnalytics → EmpBilling → EmpSettings / EmpTeam
```

**Designed:** Full `5-employer` set + edge cases. Agent marketplace (`6-*`) deferred by design rule.

---

## 2. Route inventory vs design inventory

| Area | Design screens | App presence | Completeness |
| --- | --- | --- | --- |
| 0 Splash / Welcome | Yes | Mobile routes | Strong |
| 1 Onboarding | Multi-step | `lib/onboarding/steps.ts` + screens | Strong structure; polish/motion gaps |
| 2 Discover + edges | Full + loading/empty/error | Discover stack | Core OK; motion/QA needed |
| 3 Apply / Tracker / Saved | Yes | Routes exist | Confirm Applied integrity |
| 4 Profile / RI / Paywall | Yes | RI backend strong; Studio UI partial | **Priority** |
| 5 Employer | Full set | Web employer app | Density / pipeline polish |
| 6 Agent marketplace | Designed | **Do not build** unless asked | Deferred |
| Public marketing | Dual CTAs | Web | Hierarchy polish |

---

## 3. Findings (severity)

### Critical

| ID | Finding | Impact |
| --- | --- | --- |
| C1 | Resume Intelligence Studio not yet a signature dual-pane product | Competitive gap vs Rezi |
| C2 | Candidate home risks widget clutter vs Linear “one composition” | Weak first session |
| C3 | Paywall must stay honesty-gated (QA / store off) | Trust / store review |

### High

| ID | Finding | Impact |
| --- | --- | --- |
| H1 | Onboarding can feel long before first Discover | Activation drop |
| H2 | Swipe motion / undo / reduced-motion incomplete vs Tinder-class | Signature moment weak |
| H3 | Employer pipeline density below folk/Twenty refs | Enterprise credibility |
| H4 | AI surfaces must not show dead / fake capabilities | Trust |
| H5 | Dark theme tokens less mature than light paper system | Premium incomplete |

### Medium

| ID | Finding | Impact |
| --- | --- | --- |
| M1 | Inconsistent empty/error copy across areas | Polish |
| M2 | Dead or stub controls on secondary settings | Completeness |
| M3 | Tablet breakpoints underspecified | Responsive |
| M4 | Chart / analytics motion missing | Employer delight |
| M5 | Shared element transitions absent | Continuity |

### Low

| ID | Finding |
| --- | --- |
| L1 | Icon weight inconsistency |
| L2 | Occasional hard-coded spacing vs 8px grid |
| L3 | Marketing vs app token drift |

---

## 4. Information architecture verdict

**Candidate:** Tab / stack model (Discover, Tracker, Profile, etc.) is sound. Elevate **Today home** and **RI Studio** as destinations, not buried tools.

**Employer:** Classic ATS IA is correct. Increase **pipeline-first** gravity; demote vanity metrics.

**Do not:** Add agent marketplace; show hire-probability scores; auto-answer right-to-work; mark Applied without confirm/email.

---

## 5. Design language gap (pre–Phase 2)

Existing truth: `design/tokens` — paper canvas, jade accent, Space Grotesk + Inter, 390×844 frame. Strong foundation.

Missing for “world-class”: motion system doc, AI component specs, dark theme parity, editor chrome, paywall narrative, employer density tokens.

**Direction:** Evolve jade/paper into **HireAsian Signature** — do not replace with generic purple SaaS or cream/terracotta cliché.

---

## 6. Phase sequencing (post-audit)

1. ✅ Mobbin + Rezi + this audit + design/motion systems + matrix  
2. Implement batches: Onboarding → Home → Discover → RI Studio → Paywall → Employer → Motion pass → Completeness → Visual QA  
3. One consolidated visual correction pass  
4. **No production deploy**

---

## 7. Backend / capability honesty

Preserve: match-1.0, RI, JSRI, tailor, CPI, entitlements, payment architecture (non-prod activation).

Document-only until implemented: any UI that needs new AI endpoints; do not invent backends. Prefer wiring existing RI/match APIs into premium UX.
