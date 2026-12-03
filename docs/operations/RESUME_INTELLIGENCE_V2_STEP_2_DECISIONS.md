# Resume Intelligence V2 — Step 2 Decisions Register

**Date:** 2026-12-02  
**Mode:** Design only — awaiting human review before Step 3.

---

## 1. Decisions

| ID | Decision | Rationale |
| --- | --- | --- |
| D1 | Additive intelligence layer; **no second resume model** | Audit: single Candidate SoT |
| D2 | **Option C hybrid taxonomy**: HA canonical + ESCO primary + O\*NET complementary | Multilingual + US detail + emerging skills |
| D3 | Pin **ESCO v1.2.1** + **O\*NET 31.0** locally when import approved | Reproducibility; no runtime API default |
| D4 | Snapshot-first storage for MVP evidence/scores | Simpler privacy/delete; recomputeable |
| D5 | Four separate products: RQ, RJ, AR, CP | Completeness ≠ quality; match-1.0 unchanged |
| D6 | RJ-2.x is side channel; **do not mutate match-1.0** in V2 launch | Marketplace stability |
| D7 | Record **missing_salary=100** as known defect; fix in later step with tests | Step 2 forbids weight changes |
| D8 | Deterministic core; **no paid AI** | Founder deferral |
| D9 | Skill mention ≠ proficiency; cert ≠ competence; transferable ≠ demonstrated | Evidence graph principles |
| D10 | Career gaps **never** reduce RQ | Fairness |
| D11 | Mobile wires insights **additively** after fact review | Current screens unwired |
| D12 | Step 3 starts with pure functions + fixtures before any migration | Lowest risk |

---

## 2. Rejected alternatives

| Alternative | Why rejected |
| --- | --- |
| Replace resume_facts with graph DB | Breaks mobile/API; duplicate model |
| ESCO-only | Weak for global tech tooling & US task detail |
| O\*NET-only | Weak multilingual / non-US corridor fit |
| Runtime ESCO/O\*NET APIs as default | Fragility, licence/ops coupling, non-determinism |
| Single combined “intelligence score” | Violates separation principle |
| Auto-apply LLM rewrites | Invents content; paid AI; consent issues |
| Fix match-1.0 salary renormalisation in Step 2 | Out of scope; design-only |

---

## 3. Skill normalisation hierarchy (design)

1. Exact canonical id  
2. Exact alias  
3. Verified synonym (reviewed)  
4. Taxonomy equivalence mapping (`exact`)  
5. Closely related (`related` / `close`) — **not equivalent**  
6. Transferable — labelled inference  
7. Semantic similarity candidate — **review required** (future; no LLM required for V2 MVP)

**Examples:** React≡React.js; JavaScript↔React related; product ownership↔product management overlapping; financial analysis↔modelling related.

**Ambiguous abbreviations** → `ambiguous`, no auto demonstrated.

**Versioned alias dictionary** ships inside taxonomy pack; human correction via review API + pack PR process.

**Thresholds:** not frozen numerically until labelled eval measures false synonym rate. Default policy: auto only for tiers 1–2; tier 3 needs reviewed flag; 5–7 never silently equal.

---

## 4. Chronology design (design)

| Concept | Rule |
| --- | --- |
| Precision | year / month / day / unknown |
| Missing dates | Do not invent; interval `ambiguity_state=missing_dates`; exclude from month totals or mark unknown |
| Current role | `end=null`, `is_current=true` |
| Overlap FT | Credit union of months once for total professional experience |
| Part-time | Separate `employment_type=pt`; do not equate to FT months without evidence |
| Contract / freelance / internship | Distinct `interval_kind` |
| Projects | Not employment; separate duration |
| Gaps | Visible in timeline; **zero RQ penalty** |
| Trace | Each total emits step list for explainability |

**Outputs:** `total_calendar_months_nonoverlap_ft`, `relevant_occupation_months`, `skill_evidence_span`, `project_months` — all nullable when unknown.

**Edge examples:** concurrent FT roles → union; internship + FT overlap → kinds separate; project during employment → project months not added to employment total.

---

## 5. Future scoring weight hypotheses (not implemented)

Recorded for Step 3 design of RQ/RJ only — **not applied now**.

**RQ hypothesis:** experience/achievement 25, narrative 15, skills evidence 15, structure 15, impact 10, credentials 10, completeness/consistency 10.

**RJ hypothesis:** required skills evidence 30, responsibilities 25, seniority/scope 15, domain 10, credentials if required 10, location/eligibility 10.

Validation via evaluation — do not tune to vanity benchmarks.

---

## 6. Evaluation plan (dataset not created yet)

**Target:** ≥100 carefully reviewed cases before strong quality claims; ≥200 before marketing claims.

**Coverage dimensions:** ≥10 occupation families; early/mid/senior; career changers; freelancers; PK/UAE/SEA/EU/remote; Unicode names; PDF/DOCX/multi-column; overlaps; missing dates; ambiguous skills; false inferences; contradictions; transferable skills.

**Labels:** synthetic and/or anonymised licensed; dual review where possible; disagreement rate tracked; dataset versioned (`eval-set-YYYY.MM.N`).

**Metrics:** extraction P/R; date accuracy; skill P/R; normalisation accuracy; evidence attribution accuracy; false inference rate; chronology accuracy; recommendation usefulness (rubric); score reproducibility; counterfactual invariance; ranking P@K/NDCG only where ground truth ranks exist.

**Annotation:** written guidelines; no private resumes to external AI services.

---

## 7. Migration strategy recommendation

1. **Step 3a:** Algorithms as libraries + unit tests; taxonomy **fixtures** (tiny), not full ESCO import.  
2. **Step 3b:** Extend `GET /me/resume-intelligence` response additively **or** ship `/v2` behind flag.  
3. **Step 3c:** Forward migration for `resume_analysis_snapshots` if persistence needed.  
4. **Step 3d:** Human-approved taxonomy pack import + attribution surfaces.  
5. Never rewrite Phase 21/22 or match-1.0 behaviour without explicit change request.

---

## 8. Risks

| Risk | Severity | Mitigation |
| --- | --- | --- |
| Legal packaging of ESCO/ISCO/O\*NET | Med | Counsel review before redistributing packs |
| Parser still weak on PDF columns | High for RQ | Improve parser in Step 3; insufficient_evidence states |
| Over-claiming from hybrid taxonomy | Med | UI limitations + native unmapped skills |
| Snapshot storage growth | Low | Cap retained snapshots |
| Mobile still unwired | Med | Explicit UX integration task in Step 6 |
| Touching dirty tree | Med | New files only |

---

## 9. Unresolved questions (need human input)

1. Approve Option C taxonomy + pin versions?  
2. Counsel OK to vendor taxonomy snapshots in repo/Docker image?  
3. Persist evidence tables in V2 MVP or snapshot JSON only?  
4. Ship `/v2` routes vs evolve existing `/me/resume-intelligence`?  
5. Priority corridor languages beyond EN for ESCO labels (e.g. AR)?  
6. When to schedule match-1.0 missing_salary fix relative to RQ work?

---

## 10. Step 3 prerequisites (do not start until approved)

- [ ] Human approval of this Step 2 pack  
- [ ] Taxonomy licence acknowledgement  
- [ ] Agreement on snapshot-first vs tables  
- [ ] Agreement that match-1.0 stays frozen except separately scheduled salary defect  
- [ ] No paid AI keys required for core path  

---

## 11. Compliance confirmation (this step)

| Constraint | Status |
| --- | --- |
| No application code changed | **Confirmed** |
| No database schema changed | **Confirmed** |
| No migrations created | **Confirmed** |
| No environment files changed | **Confirmed** |
| No dependencies installed | **Confirmed** |
| No taxonomy datasets downloaded into app | **Confirmed** |
| No paid AI calls | **Confirmed** |
| No existing user changes overwritten | **Confirmed** |
| Step 3 not started | **Confirmed** |
