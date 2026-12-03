# HireAsian design system — Signature

**Date:** 2026-12-03  
**Source of truth (implementation):** `design/tokens/` + this document for product-level extensions.  
**Frame:** 390 × 844 · Side margin 24px · 8px spacing grid · 44px min touch.  
**Fonts:** Space Grotesk (headings, numbers) · Inter (body, UI). No text < 12px.

Evolve the existing jade/paper language. Do **not** reset to generic purple SaaS, cream-terracotta cliché, or glassmorphism theater.

**External craft skills (2026-12-03):**  
- `emil-design-eng` / `animate-expo` / `gestures` — product UI polish, Expo motion, swipe physics.  
- `design-taste-frontend` — marketing / company-site anti-slop (not for overriding in-app jade tokens).
---

## 1. Brand personality

| Trait | Expression |
| --- | --- |
| Modern | Clean geometry, generous whitespace, decisive type |
| Premium | Paper surfaces, restrained jade, precise radii |
| Intelligent | AI as calm evidence, not neon glow |
| Human | Warm paper, clear language, celebration without gimmicks |
| Confident | Strong hierarchy; one job per section |
| Global | Locale-ready prices; no US-only hard-coding |
| Interactive | Motion as feedback; buttons for every gesture |
| Distinctive | Jade + Space Grotesk signature — not LinkedIn blue or Rezi purple |

---

## 2. Color system

Use CSS variables / Tailwind preset from `design/tokens`. Conceptual roles:

| Role | Light | Dark | Notes |
| --- | --- | --- | --- |
| Canvas | Warm paper | Deep ink | Avoid pure #000 / #FFF flat voids |
| Surface | Paper elevated | Raised ink | Soft separation, not heavy cards by default |
| Text primary | Near-black | Near-white | |
| Text secondary | Muted ink | Muted paper | |
| Accent | Jade | Jade (slightly brighter) | Brand — CTAs, progress, success |
| Accent soft | Jade tint | Jade wash | Chips, selected |
| Danger | Coral/red token | Same | Errors, discard swipe |
| Warning | Amber token | Same | Incomplete profile |
| Border | Hairline paper-edge | Hairline ink-edge | Prefer borders over shadows for density UIs |
| Focus | Jade ring | Jade ring | Visible keyboard focus |

**Avoid:** Purple-indigo gradients, glow stacks, rainbow AI auras unless a deliberate micro-moment.

**Match scores:** Fit language only — never “chance of getting hired.”

---

## 3. Typography

| Use | Font | Typical size | Weight |
| --- | --- | --- | --- |
| Display / brand | Space Grotesk | 28–40 | 600–700 |
| Screen title | Space Grotesk | 22–28 | 600 |
| Section title | Space Grotesk | 16–20 | 600 |
| Numbers / scores | Space Grotesk | tabular | 600 |
| Body | Inter | 14–16 | 400–500 |
| Meta / captions | Inter | 12–13 | 400–500 |
| Button | Inter | 14–16 | 600 |

Line length on mobile: prefer short supporting sentences. One headline job per section.

---

## 4. Spacing, radius, depth

- **Grid:** 8px; common gaps 8 / 16 / 24 / 32.  
- **Side margin:** 24px (mobile frame).  
- **Radius:** Prefer existing token radii (buttons, inputs, sheets). Cards only when interaction requires a container.  
- **Shadows:** Soft, single-layer for floating sheets/modals. Employer tables: borders > shadows.  
- **Depth layers:** Canvas → Surface → Overlay → Sheet → Toast.

---

## 5. Components

### Buttons
- Primary: jade fill, high contrast label.  
- Secondary: outline / ghost on paper.  
- Destructive: danger token.  
- Disabled: state **what’s missing** (“Add a valid email to continue”).  
- Touch ≥ 44px.

### Inputs
- Clear labels, helper, error below.  
- Large tap targets; real `<label>` association.

### Navigation
- Candidate: bottom tabs + clear titles.  
- Employer: left rail + dense content.  
- Always provide non-gesture alternatives.

### Cards
- Default: **no cards**.  
- Allowed: job swipe card, interactive list rows, pipeline stage cards.  
- Hero marketing: full-bleed; no floating promo stickers on media.

### Modals / drawers / sheets
- Airbnb-like rise for consent, filters, OTP.  
- Esc / backdrop dismiss where safe; confirm for destructive.

### Tables (employer)
- Dense rows, sticky headers, stage pills, logo + meta.  
- Readable at enterprise density (folk/Twenty lesson).

### Charts
- Jade + muted series; animate once on enter; respect reduced motion.

### AI components
- **Suggestion item:** Detected · Why · Proposal · Accept · Reject · Undo.  
- **Streaming:** Only when backend streams; otherwise determinate progress.  
- **Failure:** Graceful retry; no fake “thinking” forever.  
- **Honesty:** Never invent facts; label sources / evidence.

### Empty / loading / error
- Empty: invitation + primary action (Linear empty lesson).  
- Loading: skeletons matching layout; no layout jump.  
- Error: plain language + Retry.

---

## 6. Light & dark

Ship parity for candidate critical paths first (Discover, Apply, RI, Profile, Paywall), then employer.

Dark: keep jade accent; reduce glow; maintain contrast ≥ WCAG AA for text/UI.

---

## 7. Iconography

- Consistent stroke weight; prefer existing set.  
- Semantic color only for status (saved, passed, error).  
- No emoji as primary UI affordances.

---

## 8. Content rules (product)

- Localized store price strings — never hard-code `$9.99` / fake USD theater. Proposed candidate plans: quarterly **$30**, annual **$99** (display via store localization).  
- No auto right-to-work answers.  
- No Applied without user confirmation or confirmation email.  
- Ranking ignores name, photo, age, gender, ethnicity, religion, nationality.

---

## 9. Implementation mapping

| Spec | Code |
| --- | --- |
| Tokens | `design/tokens/` CSS + Tailwind preset |
| Screens | `design/screens/**/*.dc.html` + inventory |
| Behavior | `design/handoff.md` |
| Motion | `docs/design/HIREASIAN_MOTION_SYSTEM.md` |
| Research | `docs/design/MOBBIN_RESEARCH_LIBRARY.md` |

When building UI: match `design/screens` + screenshots first; use this doc for gaps (AI chrome, dark, employer density, paywall narrative).
