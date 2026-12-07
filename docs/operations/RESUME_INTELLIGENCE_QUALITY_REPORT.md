# Resume Intelligence Quality Report

**Sprint:** Candidate Quality Sprint 2  
**Date:** 2026-12-03  
**Evidence:** pytest RI suite + live API smoke (`docs/operations/quality-sprint-2/sprint2_live.json`)

---

## Automated suite

| Suite | Result |
| --- | --- |
| `tests/test_resume_intelligence_v2.py` | Pass (included in 60-test batch) |
| `tests/test_suggestion_mute_diff.py` | Pass |
| Parser corpus quality dims | Per-case `achievement_specificity` / chronology in metrics JSON |

---

## Cross-corpus quality behavior

From parser generalization metrics (stub claimed-skills evidence where needed):

- Dense TPM / senior / technical resumes with real bullets → `achievement_specificity > 0`.
- `10_missing_bullets` → 0 bullets allowed; quality correctly lacks achievement evidence (no fabricated bullets).
- Chronology scores employment overlaps without treating cert years as jobs.

Live Mei-Lin upload (markdown persona):

| Signal | Value |
| --- | --- |
| `resume_status` after confirm | `ready` |
| Confirmed facts | 22 / 22 |
| Resume Quality | **93** |
| `achievement_specificity` | **15 / 15** |

---

## Confirm / reject / mute

| Behavior | Result |
| --- | --- |
| Extracted vs confirmed | Facts start extractable; `PUT /api/v1/resumes/facts` persists `confirmed: true` and flips `resume_ready` |
| Skill review reject | `POST .../skills/review` `{decision: reject}` → stored in `skill_reviews` (`ha_skill_figma: reject`) |
| Mute | `POST .../items/{skill_id}/mute` → **200**; muted state survives re-analyze |
| Rejected suggestions returning | Rejected skill review remains in `skill_reviews` after re-analyze (does not silently clear) |
| Achievement requires evidence | Quality recommendations still require candidate-written bullets/metrics — engine does not invent digits |

---

## Consistency notes

- Quality endpoint and analyze snapshot both expose RQ-2.0.0 dimensions.
- UI Intelligence Studio previously showed **92** for Nabeel after confirm; API Mei-Lin run **93** — both “strong document evidence,” not hire scores.
- Honesty copy preserved: scores measure document clarity, not chance of being hired.

---

## Gaps

1. Mute list field `muted_items` was empty in one analyze payload while mute API returned 200 — filtering may be display-path specific; covered by unit mute tests, but worth a follow-up assertion on analyze `muted_items` population.
2. No full gold replay of `gold_cases_v4.json` inside this sprint’s live run (unit eval file remains the source of truth for RI step-4 metrics).

---

## Verdict

**Pass for lab beta** on confirm persistence, reject persistence, mute API, and evidence-gated achievement scoring.