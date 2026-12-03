# HireAsian motion system

**Date:** 2026-12-03  
**Priority:** Animation is a top-level product requirement, not decoration.  
**Libraries:** Prefer existing Expo / Reanimated / web motion stacks already in repo. Avoid new deps unless necessary.  
**Accessibility:** Honor `prefers-reduced-motion` — disable decorative motion; keep instant state changes.

**Craft skills (installed):** Emil Kowalski `animate-expo`, `gestures`, `emil-design-eng`; Leonxlnx `design-taste-frontend` (marketing surfaces). Product UI follows Emil; HireAsian jade/paper tokens + Space Grotesk/Inter remain non-negotiable over taste-skill font/palette dealers.

---

## 1. Principles

1. **Feedback over flair** — motion answers “what happened?”  
2. **Never block critical actions** — apply, save, undo stay immediate.  
3. **One physics language** — shared springs/easings across surfaces.  
4. **Gesture = button** — every swipe has an equivalent control.  
5. **Reduced motion first** — design the static state; motion is enhancement.  
6. **Performant on mobile** — transform/opacity; avoid layout thrash.

---

## 2. Timing tokens (conceptual)

| Token | Duration | Use |
| --- | --- | --- |
| `motion.instant` | 0–80ms | Toggles, press opacity |
| `motion.fast` | 120–180ms | Micro-interactions, chips |
| `motion.base` | 200–280ms | Sheets, fades, page content |
| `motion.slow` | 280–450ms | Card fly-off, celebrate |
| `motion.progress` | continuous | Determinate bars, parsing |

**Code:** `apps/mobile/lib/motion/easing.ts` — `easeOutStrong`, `easeDrawer`, `SPRING_SNAP`, `SPRING_FLY`, `SPRING_PRESS`.

**Emil gates (always):**
1. Frequency → often used (tabs, toggles) = no / near-zero motion.
2. Purpose named (feedback, spatial, state, prevent jarring, delight).
3. Transform/opacity only; width only on absolute fills (progress).
4. Enter/exit → ease-out; never `ease-in` for UI enter.
5. Gestures: track 1:1 (no spring while finger down); release = velocity-seeded spring; fast snap-back.
6. Never `scale(0)` — use `0.95–0.97` + opacity.
7. Reduced motion ships with the animation.

---

## 3. Signature motions

| # | Moment | Spec | Reduced motion |
| --- | --- | --- | --- |
| 1 | Onboarding progression | Step crossfade + progress fill spring; chip select scale 0.98→1 | Instant step swap; progress jump |
| 2 | Job discovery cards | Stack parallax; drag rotate ≤8°; threshold commit | Instant remove; no drag tilt |
| 3 | Swipe gestures | Fly-off + color flash (save jade / pass muted) | Button-only; flash optional |
| 4 | Match feedback | Factor list stagger 40ms; score count-up | Show final numbers |
| 5 | Resume intelligence | Suggestion slide-in; accept check morph; reject fade | List appear static |
| 6 | AI processing | Determinate/indeterminate bar; stream tokens if real | Spinner or static “Working…” |
| 7 | Profile completion | Ring/arc progress; section unlock | Static % |
| 8 | Dashboard transitions | Soft opacity + 8px rise on enter | Opacity only or none |
| 9 | Charts / metrics | Draw-on once | Final chart |
| 10 | Application status | Pill color morph + subtle pulse once | Color change only |
| 11 | Notifications | Toast slide + auto-dismiss | Instant toast |
| 12 | Modals / drawers | Sheet rise + backdrop fade | Instant present |
| 13 | Page transitions | Shared opacity; optional shared-element job card→detail | Hard cut |
| 14 | Employer pipeline | Card drag between columns; settle spring | Click move, no drag anim |
| 15 | Paywall presentation | Plan highlight spring; benefit stagger | Static layout |

---

## 4. Discover card contract

- Drag updates translation + rotation.  
- Release below threshold → spring home.  
- Past threshold → commit save/pass → next card.  
- **Never** submit application or grant autonomous apply on swipe.  
- Undo restores previous card with reverse spring.  
- Buttons mirror commit paths exactly.

---

## 5. RI Studio motion

- Preview pane stable; suggestion list staggers.  
- Accept: row collapses with check; document highlight briefly.  
- Reject: row fades; undo snackbar ~5s.  
- Version switch: crossfade preview.

---

## 5b. Loading language (HireAsian brand)

| Surface | Component | Behavior |
| --- | --- | --- |
| Cold start | `BrandLoader` `splash` | Card stack metaphor + jade ring + mark + wordmark |
| Screen fetch | `BrandLoader` `screen` | Same system, shorter label |
| Inline / header | `BrandLoader` `inline` | Mark + fast ring only |
| Skeletons | `Shimmer` + layout bones | Opacity pulse; Discover uses both |
| Web employer | `BrandSpinner` + `LoadingBlock` | 720ms linear spin; reduced-motion static |

**Purpose:** state indication + perceived speed (fast ring). Not decorative forever-loops on tab switches.  
**Reduced motion:** static mark, no deck / spin / shimmer pulse.

## 6. AI loading honesty

| Backend | UI |
| --- | --- |
| Streaming tokens | Append text; caret optional |
| Async job + poll | Determinate if % known; else skeleton + cancel |
| Unavailable | Hide entry points — no dead AI buttons |

---

## 7. Implementation notes

- Children of scrolling flex columns: `flex-shrink: 0` (existing rule).  
- Prefer Reanimated / CSS variables for durations so reduced-motion media queries can zero them.  
- Test 60fps on mid-tier phones; drop shadows during drag if needed.  
- Document any new animation util under `apps/mobile` / web shared motion helpers — keep API small (`fadeIn`, `springPress`, `cardFly`, `staggerChildren`).

---

## 8. QA checklist

- [ ] Reduced-motion: no decorative motion  
- [ ] Swipe ≡ buttons  
- [ ] Undo works after swipe  
- [ ] Paywall doesn’t trap focus mid-animation  
- [ ] Employer column drag doesn’t lose candidate id  
- [ ] No motion delays Apply confirm CTA  
