# Nabeel E2E — after fix scorecard (2026-12-03)

Account: `nabeel.fix.1796318719@example.com`  
Artifacts: this folder `after-*.png`, `/tmp/nabeel_e2e_after.json`  
API: rate limits **enabled** (no `HIREASIAN_DISABLE_RATE_LIMIT`)

## Before → After

| Metric | Before | After |
| --- | --- | --- |
| Experience bullets | **0** | **17** |
| `achievement_specificity` | **0 / 15** | **15 / 15** |
| Resume Quality | **62** | **89** (API) / **92** (UI after confirm) |
| Degree / cert | 1 mashed blob | **BS** + **PMP** separated |
| `date_chronology_consistency` | 3 / 5 | **4 / 5** (overlap-only; concurrent roles) |
| Tailor suggestions | **1** (add summary) | **4** (skills reorder, role lead, ask Product metrics, ask A/B testing — no fabrication) |
| Match-1.0 overall (Lumen GPM) | **60** | **75** |
| Skill keyword / required skills | **0** (“no structured skills”) | **5/7** overlap (`score ≈ 0.71`) |
| Discover unlock copy | “Full reasons unlock after profile parse” while ready | “Fit uses your parsed resume…” + prefs CTA |
| Saved rows on web | Counts only, blank body | Both cards visible (Priority + Interested) |
| Job Detail a11y leak | `transform-origin` warning control | **Gone** |
| 429s under rate limits (40 tab-switch GETs) | Storm / many 429s | **0** |

## Root cause → fix (by item)

### 1. PDF bullets / degree-cert / chronology
- **Cause:** ALL-CAPS section headers ignored; pypdf strips bullet glyphs; prose never promoted to `kind=experience`; education+PMP mashed; chronology treated summary/cert/`ai_guessed` as employment.
- **Files:** `services/api/app/services/resume_parse.py`, `services/api/app/modules/resume_intelligence_v2/chronology.py`
- **Test:** `services/api/tests/test_resume_parse_pdf_layout.py` + fixture `tests/fixtures/resume_parse/nabeel_tpm_layout.txt`

### 2. Saved blank on web
- **Cause:** Reanimated `FadeIn`/`LinearTransition` left opacity 0 on RN-web.
- **Files:** `apps/mobile/app/(tabs)/saved.tsx` — plain `View` on web.

### 3. Discover parse copy
- **Cause:** Hardcoded in `SwipeCard` with no resume state.
- **Files:** `SwipeCard.tsx`, `SwipeDeck.tsx`, `discover.tsx` — gated on `resume_ready`; prefs CTA when logistics incomplete.

### 4. Rate limits + session gate
- Gate memoization already landed earlier; verified **0×429** with limits on.
- API restarted **without** `HIREASIAN_DISABLE_RATE_LIMIT`.

### 5. Seed structured skills
- **Files:** `services/api/docker/entrypoint.sh` (stable upsert for Lumen/Orbit/Nova) + live DB patch for `bbbbbbbb-…`.

### 6. `transform-origin`
- **Cause:** `ScoreRing` `origin`/`rotation` → invalid DOM prop on web.
- **Files:** `apps/mobile/components/ui/ScoreRing.tsx` → SVG `transform=rotate(...)`.

### 7. localhost vs 127.0.0.1
- **Files:** `apps/mobile/lib/api.ts`, `apps/mobile/lib/auth/employer-gate.ts` default → `http://127.0.0.1:8000`.

## After screenshots

| File | Screen |
| --- | --- |
| `after-discover-nabeel.png` | Discover — resume-ready copy, fit honesty |
| `after-saved-nabeel.png` | Saved — both job rows visible |
| `after-job-lumen-nabeel.png` | Job — 75 fit, 5/7 skills |
| `after-tailor-nabeel.png` | Tailor — 4 pending suggestions |
| `after-ri-nabeel.png` | Intelligence Studio — quality 92 |

## Guardrails checked
- Tailor asks for real Product metrics / A/B testing evidence — does not invent.
- Match / RI copy still states fit ≠ hire.
- Apply path unchanged (not re-submitted in this pass).
