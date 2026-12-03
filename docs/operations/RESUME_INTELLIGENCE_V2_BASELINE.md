# Resume Intelligence V2 — Baseline (pre-algorithm)

**Captured:** 2026-12-02  
**Purpose:** Freeze current behaviour before V2 design/implementation.  
**AI / external:** No paid LLM calls; no external taxonomy downloads in this step.

---

## 1. Environment

| Item | Value |
| --- | --- |
| Branch | `main` (dirty working tree preserved) |
| API migration head | `20261202_0022` |
| Parser | `app/services/resume_parse.py` (heuristic) |
| Intelligence | `intel-1.0` completeness |
| Matching | `match-1.0` |
| Resume Quality /100 | **not implemented** |

---

## 2. Test commands (exact results)

### Resume + intelligence + matching subset

```bash
cd services/api
uv run pytest tests/test_resume_workflow.py \
  tests/test_resume_parse_markdown.py \
  tests/test_resume_mandatory.py \
  tests/test_matching_engine.py \
  tests/test_intelligence_api.py \
  tests/test_profile_sanitize.py \
  tests/test_fit_scrubbed.py -q --tb=line
```

**Result:** **31 passed**, 0 failed (3.51s)

### Phase 21 / 22 regression (must stay green for V2)

```bash
uv run pytest tests/test_phase21_autonomous_apply.py \
  tests/test_phase22_autonomous_apply.py -q --tb=line
```

**Result:** **28 passed**, 0 failed (12.99s)

---

## 3. Persona parse baseline (deterministic parser)

Source: `fixtures/personas/*/cv.md` via `parse_resume_text` + `analyze_resume` / `build_candidate_intelligence` (empty profile).

| Persona | Facts | Roles | Confirmed skill names (parser) | Completeness % | Missing keys |
| --- | ---: | ---: | --- | ---: | --- |
| aisha-rahman | 13 | 3 | Payments, A/B Testing, Stakeholder | 45 | [] |
| arjun-patel | 15 | 3 | Python, SQL, Apis, Fastapi | 45 | [] |
| mei-lin-tan | 19 | 3 | SQL, Figma, Payments, Roadmaps, A/B Testing, Stakeholder | 45 | [] |
| sofia-reyes | 12 | 3 | SQL, Stakeholder, Notion | 45 | [] |
| yuki-nakamura | 11 | 3 | Figma, Roadmaps | 45 | [] |

**Determinism:** same Arjun CV → completeness 45 twice (`True`).

**Interpretation:** Completeness 45 reflects roles+skills+education only (~45 of 100 weights). Preference fields empty. **Do not treat as Resume Quality.**

**Vs prior QA (`RESUME_AI_ACCURACY.md`):** Sofía roles now extract (H3 fix); skill naming still synonym-weak (`Stakeholder` vs “stakeholder management”; `Apis` casing).

Historical skill overlap (upload path QA): **11/17 ≈ 65%**.

---

## 4. match-1.0 eval case scores (baseline)

Algorithm: `match-1.0` · Cases: **14** (6 labelled `synthetic=True` in Phase 22)

| Case id | Score | Synthetic |
| --- | ---: | --- |
| strong_sg_pm | 100 | no |
| weak_keyword_only | 28 | no |
| mismatch_skills | 35 | no |
| mismatch_seniority | 35 | no |
| mismatch_location | 58 | no |
| mismatch_remote | 58 | no |
| incomplete_profile | null | no |
| missing_salary | 100 | no |
| pk_to_uae | 58 | yes |
| pk_to_remote | 58 | yes |
| unknown_work_auth | 58 | yes |
| multi_location_job | 72 | yes |
| transferable_skills | 35 | yes |
| conflicting_source_location | 58 | yes |

**Note:** `missing_salary` overall **100** shows renormalization when salary dimension is unavailable — V2 job analysis must keep this limitation explicit and must not claim salary fit.

---

## 5. Capability classification (pre-V2)

| Capability | Classification |
| --- | --- |
| PDF/DOCX/md text extract | Implemented and tested (md strong; PDF/DOCX lightly) |
| OCR scanned PDF | Not implemented |
| Fact confirm / ready gate | Implemented and tested |
| Profile completeness | Implemented and tested |
| Resume Quality /100 | Not implemented |
| Evidence-to-skill graph | Not implemented |
| ESCO/O*NET taxonomy | Not implemented |
| Experience chronology | Not implemented |
| Achievement rubric | Not implemented |
| Job match-1.0 | Implemented and tested |
| Job–resume gap (skills) | Implemented and tested |
| Application readiness checklist | Partial |
| Career adjacency engine | Not implemented |
| Recommendation accept/reject | Not implemented |
| Mobile resume-intelligence UI | Not implemented (API exists) |
| Fairness scrubbing | Implemented and tested |
| 100+ labelled eval set | Not implemented |
| Paid LLM enrich | Mocked/blocked without keys |

---

## 6. Explicit non-claims

- Completeness is not Resume Quality.  
- match-1.0 score is not hiring probability.  
- Synthetic corridor eval is not production relevance.  
- Parser keyword skills are not demonstrated proficiency.  
- No ESCO/O*NET licensing decision has been made yet.

---

## 7. Next step

STEP 2 — Design: `docs/architecture/RESUME_INTELLIGENCE_V2_DESIGN.md`  
Do not change scoring algorithms until design + taxonomy license decisions are recorded.
