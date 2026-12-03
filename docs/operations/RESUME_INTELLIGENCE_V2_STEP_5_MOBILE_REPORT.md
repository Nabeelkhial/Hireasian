# Resume Intelligence V2 — Step 5 mobile report

**Date:** 2026-12-02  
**Mode:** Product integration + UX  
**Production:** not deployed · **Paid AI:** none  

---

## Implementation plan (pre-code)

| Decision | Choice |
| --- | --- |
| Placement | Inside existing `/resume` area as `/resume/intelligence` — not a second resume product |
| Entry points | Resume manager card + primary CTA; Profile “Resume insights” link |
| Unchanged | Upload, parse, fact review, builder, templates, preview, matching, employer, Phase 21/22 |
| APIs | Authenticated `GET/POST …/resume-intelligence/v2*` only |
| Stale analysis | `GET /v2` always aligns to current facts (server idempotent); Refresh calls `POST /analyze` |
| Reviews | Existing `POST …/skills/review` only |
| History UI | Deferred — no candidate need beyond “last analysed” metadata |

---

## Screens and components

| Path | Role |
| --- | --- |
| `apps/mobile/app/resume/intelligence.tsx` | **New** Resume insights screen |
| `apps/mobile/components/resume/IntelligenceSections.tsx` | Quality hero, dimensions, recommendations, skill groups + review actions |
| `apps/mobile/lib/resume/intelligence.ts` | Types, API client, grouping, score formatting, recommendation mapping |
| `apps/mobile/lib/resume/intelligence.test.ts` | Unit tests |
| `apps/mobile/app/resume/index.tsx` | Entry card + “Resume insights” CTA |
| `apps/mobile/app/(tabs)/profile.tsx` | Link card to insights |

### Navigation

- Profile → Resume insights → `/resume/intelligence`  
- Resumes → insights card / jade button → `/resume/intelligence`  
- Insights → Edit resume facts → `/resume/review`  
- Back preserves stack  

---

## API integration

| Call | When |
| --- | --- |
| `GET /api/v1/me/resume-intelligence/v2` | Screen focus (idempotent, current-facts) |
| `POST /api/v1/me/resume-intelligence/v2/analyze` | “Refresh analysis” (deduped client-side via `inFlight`) |
| `POST /api/v1/me/resume-intelligence/v2/skills/review` | Confirm / Reject |

- Auth via existing `apiGet`/`apiPost` + token refresh.  
- User-facing errors only (`userFacingRiError`) — no internal traces.  
- Failed refresh keeps prior analysis on screen.  
- No hardcoded analysis payloads.

---

## UX behaviour

### Resume Quality
- Score as `N / 100` or **“Not enough information” / “Not scored yet”** — **never null→0**.  
- Status copy is document-focused, not hireability.  
- Ruleset/engine + last analysed timestamp.  
- Insufficient reasons from API + link to fact review.

### Breakdown
- Each dimension: score/max, explanation, engine recommendations, limitations.

### Skills
- Groups: employment demonstrated, project demonstrated, claimed, education/cert supported, transferable inferred, needs review, rejected.  
- Evidence quotes; “Confidence is not proficiency”; cert disclaimer.

### Review
- Confirm / Reject on needs-review, claimed, and transferable cards → existing review API → UI refresh.

### Recommendations
- Prioritised list from API (or dimension fallbacks). No invented achievements / stuffing.

### Loading / error / empty
- Spinner on load; retry on hard error; empty CTA to facts + analyze; soft error banner if prior data exists.

---

## Accessibility

- 44px touch targets on back, Confirm/Reject, CTAs.  
- `accessibilityRole` / labels on interactive controls.  
- Score has accessibility label.  
- Contrast via design tokens (ink/muted on paper/surface; jade accents).  
- No decorative charts; minimal motion (Pressable scale only via shared Button).

---

## Tests

```bash
cd apps/mobile && pnpm test && pnpm typecheck
```

| Suite | Result |
| --- | --- |
| Vitest (incl. RI helpers) | **31 passed** (6 files) |
| `tsc --noEmit` | **Pass** |

Covered in unit tests: null score formatting, status bands, skill grouping, recommendations sourcing, error sanitisation, API path contracts.

**Not covered by automated UI tests:** full screen render / navigation (no React Native Testing Library in project).

---

## Browser / native status

| Environment | Status |
| --- | --- |
| Vitest (Node) | **Tested** |
| TypeScript | **Tested** |
| Expo web / browser UI | **Not tested** this step (dev server not exercised end-to-end) |
| iOS/Android simulator | **Not tested** — no simulator/device run |
| Physical device | **Not tested** |

Do **not** claim native-device verification.

---

## Regression (scope)

Mobile changes are additive routes/links only. Backend RI / match / Phase 21–22 not modified in Step 5.

Prior API regression from Step 4 remains the backend baseline (`76 passed` on scoped suite). Not re-run in this step unless requested.

---

## Screenshots / evidence

None captured (no browser/simulator session). UI follows existing resume manager patterns (tokens, header, footer CTAs).

---

## Known limitations

- No snapshot history browser in mobile UI.  
- No RTL / visual regression suite for the new screen.  
- Onboarding fact-save still routes to paywall (pre-existing); insights entry is via Resumes/Profile.  
- Skill “claimed” vs “needs review” depends on engine `needs_review` / review queue flags.  
- Not production-ready without device QA.

---

## Status matrix

| Bucket | |
| --- | --- |
| **IMPLEMENTED** | Insights screen, API client, grouping, review actions, navigation entries |
| **TESTED** | Vitest + TypeScript |
| **TESTED IN BROWSER** | No |
| **TESTED ON SIMULATOR/DEVICE** | No |
| **DEFERRED** | Snapshot history UI, Career Potential, OCR, ESCO/O*NET, matching redesign |
| **BLOCKED** | — |

**STOP after Step 5.** Await human review.
