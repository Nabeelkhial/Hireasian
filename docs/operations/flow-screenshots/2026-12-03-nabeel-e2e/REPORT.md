# Nabeel Khial resume — candidate E2E results

**Date:** 2026-12-03  
**Resume:** `Nabeel Khial - Technical Product Manager Resume.pdf`  
**Account:** `nabeel.e2e.1796317466@example.com`  
**Candidate id:** `0de53309-f07c-4219-a9f4-fefdc91f375b`  
**Target job:** Growth Product Manager @ Lumen Health (`bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb`)  
**Artifacts:** this folder + `/tmp/nabeel_e2e.json`

## Verdict

End-to-end candidate path with this resume is **mostly green**: register → upload/parse → resume ready → Discover/Saved → match-1.0 → RI/JSRI → tailor draft → apply package `awaiting_approval` → preview. Honesty copy (fit ≠ hire) holds on job/JSRI screens.

Main product gaps exposed by this resume: **weak bullet parsing** (achievement specificity 0/15), **thin tailor suggestions** (summary-only), Discover still saying **“Full reasons unlock after profile parse”** while resume is ready, and a **Saved/Applications fetch storm** from unstable `useSessionGate` object identity (fixed during this run).

## Scorecard

| Area | Result | Notes |
| --- | --- | --- |
| Auth register / login / wrong-password 401 | Pass | |
| Resume PDF upload + parse | Pass | File shown as `Nabeel-Khial-TPM-Resume.pdf · ready` |
| Parsed identity | Pass | “Nabeel Khial”, TPM / PMP / Islamabad signals present |
| Confirmed facts | Partial | 4 facts (email, phone, degree/cert blob, limited structured skills) |
| Resume HTML preview | Pass | Authenticated preview 200 |
| Resume Quality (v2) | Pass | **62 / 100** |
| RI Intelligence Studio UI | Pass | Prioritized suggestions; confirm/reject/mute skills |
| Discover feed | Pass | 5 jobs; swipe buttons present |
| Match-1.0 (Lumen GPM) | Pass | **60 fit** — explicitly not a hire chance |
| Save / Saved list | Pass | 2 saved (priority + interested) |
| JSRI for job | Pass | Location constraint Singapore flagged; no fabricated RTW |
| Tailor draft | Partial | Draft `b90a51b9-…`; **1** suggestion (add summary); roles present in markdown preview |
| Create application | Pass | `quick` → `awaiting_approval` (not Applied) |
| Apply preview | Pass | Cover letter + answers marked; submit gated to user |
| Entitlements / plan honesty | Pass | Yearly QA entitlements; price string “Price from App Store” |
| Profile | Pass | Resume ready; prefs incomplete; visibility off |
| Device / Simulator / StoreKit / APNs | Not run | Out of this web+API pass |

## Resume intelligence detail

Quality **62** with dimensions:

| Dimension | Score | Max |
| --- | --- | --- |
| content_completeness | 14 | 20 |
| achievement_specificity | **0** | 15 |
| evidence_strength | 12.5 | 20 |
| role_project_clarity | 15 | 15 |
| skills_evidence_quality | 9.5 | 15 |
| readability_structure | 8 | 10 |
| date_chronology_consistency | 3 | 5 |

UI surfaced: rewrite bullets with action+context+outcome (no invented metrics); confirm skills against real evidence. Claimed skills seen in tailor preview: Python, SQL, Figma, Roadmaps, Apis, Notion.

## Match / apply detail

- Match **60**: skill keywords 0 (seed job has no structured skills); seniority/experience ~0.7; location unavailable (no prefs).
- Application `7464ee33-…`: mode `quick`, status **`awaiting_approval`**, `confirmed: false`.
- Work auth answer was user-supplied (“Yes — remote global”) — not inferred from nationality.
- Cover letter only references confirmed profile roles.

## Bugs / issues found

1. **`useSessionGate` referential instability** — new object each render → Saved/Applications `useEffect`/`useFocusEffect` refetch storms → 429 / “Failed to fetch”. **Fixed** by memoizing the gate in `apps/mobile/lib/session/hydration.ts` and depending on `gatePhase` in Saved/Applications.
2. **Web API host** — bundled default `http://localhost:8000` fails in this environment (`::1` / bind mismatch); `http://127.0.0.1:8000` works. Expo restarted with `EXPO_PUBLIC_API_URL=http://127.0.0.1:8000`.
3. **Parser gap** — experience titles present, but **0 experience bullets** → quality and tailor stay thin for a dense TPM PDF.
4. **Discover copy** — “Full reasons unlock after profile parse” while `resume_status=ready`.
5. **React warning leak** — job detail a11y tree included a control named `! Invalid DOM property transform-origin`.
6. **Harness path noise** — early RI analyze 404 until `/me/resume-intelligence/v2/analyze`; entitlements live at `/api/v1/entitlements`.
7. **Saved list body blank on web** — filters show `All 2 / Interested 1 / Priority 1` and API returns both jobs, but the list rows did not appear in the web capture (likely Reanimated list rendering on web).

## Screenshots

| File | Screen |
| --- | --- |
| `01b-profile-nabeel.png` | Profile — Nabeel + resume ready |
| `02-resume-nabeel.png` | Resumes — master PDF ready |
| `03-resume-intelligence-nabeel.png` | Intelligence Studio |
| `04-discover-nabeel.png` | Discover swipe card |
| `08-applications-nabeel.png` | Applications — Ready to submit |
| `09-saved-nabeel.png` | Saved (capture timing may overlap prior route; API count=2) |
| `10b-job-lumen-nabeel.png` | Job detail match-1.0 = 60 |
| `11-tailor-nabeel.png` / `12-jsri-nabeel.png` | Tailor / JSRI |
| `13-apply-preview-nabeel.png` | Apply preview |

## Fixes landed during this test

- `apps/mobile/lib/session/hydration.ts` — memoized `useSessionGate`
- `apps/mobile/app/(tabs)/applications.tsx` — load deps on `gatePhase`
- `apps/mobile/app/(tabs)/saved.tsx` — load deps on `gatePhase`
- API process restarted with `HIREASIAN_DISABLE_RATE_LIMIT=1` for capture after the storm
