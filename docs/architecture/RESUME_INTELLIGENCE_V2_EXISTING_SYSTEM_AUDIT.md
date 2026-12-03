# Resume Intelligence V2 — Existing System Audit

**Date:** 2026-12-02  
**Mode:** Read-only inspection (STEP 1). No algorithm changes in this document’s scope.  
**Working tree:** Dirty `main` with substantial untracked Phase 9–22 work — preserved; no destructive resets.  
**Migration head:** `20261202_0022`  
**Phase 21/22 regression (spot-check):** 28 passed

---

## 1. Executive maturity assessment

| Capability | Maturity (0–10) | Notes |
| --- | ---: | --- |
| Upload + text extraction | 6 | PDF (pypdf), DOCX (python-docx), md/txt; no OCR; 5 MB / 20-page caps |
| Section / fact parsing | 5.5 | Heuristic markdown-oriented parser; Sofía H3 roles fixed; skills via keyword list |
| Provenance | 4 | `source` / `evidence` / `confirmed` present; no page offsets, parser version, or document section IDs |
| Skill taxonomy | 1 | Hard-coded `SKILL_HINTS` (~12 terms); no ESCO/O*NET; no synonym graph |
| Evidence-to-skill graph | 2 | Facts are flat; no demonstrated vs claimed vs transferable model |
| Experience chronology | 1 | Roles extracted as strings; no date math, overlap handling, or gap policy |
| Achievement quality | 0 | Not implemented |
| Resume Quality Score /100 | 0 | Only profile **completeness %** (preference-weighted), not RQ |
| Job Match (match-1.0) | 6 | Separate, explainable; salary-missing honesty partial (dimension omit + renormalize) |
| Application readiness | 4 | `resume_status=ready` + plan/consent elsewhere; no unified readiness checklist product |
| Career potential | 2 | Assistant / recommendations exist; not evidence-graph career adjacency |
| Recommendations UX | 3 | Gap suggestions + fact confirm; no accept/reject recommendation objects |
| Fairness / privacy | 6.5 | `PROTECTED_KEYS` scrubbed from ranking; discoverability opt-in; contact on resume but not used for match |
| Evaluation dataset | 3 | 5 personas + match eval cases (~14); historical skill overlap ~65%; no 100+ labelled RQ set |
| Mobile resume UX | 5 | Upload/review/builder/preview; **does not call** `/me/resume-intelligence` |
| LLM dependency | N/A (optional) | Deterministic path authoritative; LLM enrich gated and deferred |

**Overall resume intelligence maturity: ~4.0 / 10**  
Strong foundations for facts + matching; missing quality score, evidence graph, taxonomy, chronology, and evaluation depth required for V2.

---

## 2. Architecture map (as implemented)

```
Upload / template
    → services/api/app/api/v1/resumes.py
    → workflows/cv_parse.py  (cv.parse)
    → services/resume_parse.py  (extract_text_from_bytes + parse_resume_text)
    → Candidate.resume_text / resume_facts / resume_file_path
    → PUT /resumes/facts (candidate confirm) → mark_ready_if_eligible

Intelligence
    → modules/intelligence/profile.py     (intel-1.0 completeness + scrubbed skills)
    → modules/intelligence/resume_intel.py (gap analysis + optional LLM enrich)
    → GET /api/v1/me/intelligence
    → GET /api/v1/me/resume-intelligence

Matching (separate)
    → modules/matching/engine.py          (match-1.0)
    → GET /api/v1/jobs/{id}/match (+ resume_gap)
    → modules/matching/recommend.py
```

**No second resume table.** All master-resume state lives on `candidates` JSON/text columns (migration `20261202_0005`).

---

## 3. Data model

### 3.1 `Candidate` resume fields (`app/models/candidate.py`)

| Field | Role |
| --- | --- |
| `resume_text` | Extracted / generated markdown body |
| `resume_facts` | List of fact dicts |
| `resume_document` | Structured builder/template document |
| `resume_file_path` / `resume_file_name` | Original upload under `HIREASIAN_UPLOAD_DIR` |
| `resume_status` | `missing` \| `draft` \| `ready` (partial is response-only) |
| `resume_source` | `upload` \| `template` \| … |
| `resume_template_id` | Template id when built |
| `resume_ready_at` | Timestamp when marked ready |
| `profile` | Preferences + mirrored skills/summary |
| Privacy | `discoverable_to_employers` (default false), `share_resume_on_apply` |

### 3.2 Fact shape (`modules/profile/facts.py`)

```
kind, value, source ∈ {resume, user_entered, ai_guessed, linkedin_import},
confirmed, evidence, section, text
```

**Gaps vs V2 requirements:** no `parser_version`, `document_id`, `page`/`char_offset`, `confidence` float on facts, `normalized_value`, `candidate_confirmed_at`, skill canonical id.

### 3.3 Protected attributes

`PROTECTED_KEYS`: name, photo, age, gender, ethnicity, religion, nationality, first, last, email, phone — excluded from scrubbed ranking views. Unit tests: `test_profile_sanitize.py`, `test_fit_scrubbed.py`.

---

## 4. Parsing pipeline

| Step | Implementation | Limitation |
| --- | --- | --- |
| Formats | `.pdf`, `.docx`, `.md`, `.txt` | Scanned PDF → empty text → 422 `unreadable` (OCR not present) |
| PDF | **pypdf** (BSD) | Layout/multi-column weak; AGPL PyMuPDF intentionally avoided (`LICENSE_NOTES.md`) |
| DOCX | **python-docx** paragraphs only | Tables/headers/footers incomplete |
| Sections | `SECTION_ALIASES` + markdown `#`/`##`/`###` | Non-English / unusual headings weak |
| Roles | Heuristic titles + date ranges | Chronology not structured |
| Skills | Substring match against `SKILL_HINTS` | False negatives/positives; title-cases oddly (`Apis`) |
| Soft guess | “Likely targeting…” as `ai_guessed` unconfirmed | Not LLM; name is historical |
| Workflow | `cv.parse` → AI gateway with **deterministic fallback** | Paid LLM not required |

**Parser version:** not stamped on facts.  
**Multi-column / tables / OCR:** not production-capable.  
**Unicode:** fixtures include Sofía; names preserved in text; not systematically scored.

---

## 5. Scoring today (critical separation)

| Product | Exists? | What it is |
| --- | --- | --- |
| Resume Quality /100 | **No** | — |
| Profile completeness % | **Yes** | Weighted presence of roles/skills/prefs (`intel-1.0`) |
| Job Match /100 | **Yes** | `match-1.0` dimensions; may be `null` if insufficient |
| Application readiness | **Partial** | `resume_ready` boolean + autonomous/plan gates elsewhere |
| Career potential score | **No** | Exploratory text via assistant only |

**Baseline observation:** Persona CVs alone yield **completeness = 45** (roles+skills+education filled; preference fields empty). This is **not** a resume quality score and must not be relabelled as one in V2 UI.

---

## 6. Match-1.0 and job–resume gap

- Weights: required_skills 0.28, preferred 0.10, experience 0.16, seniority 0.10, location 0.14, employment 0.06, salary 0.08, freshness 0.08.
- Hard vs soft separated; data limitations listed; work auth never inferred.
- `job_resume_gap`: confirmed skill set vs job.skills list; honest when job has no skills.
- **Risk:** when salary (or other) dimension unavailable, weights renormalize — a strong profile vs a job with **missing salary** can still show a high overall (e.g. eval `missing_salary` → 100). Policy for autonomous apply correctly treats missing salary ≠ floor; match UI must keep the limitation visible.

Eval dataset: `modules/matching/eval_cases.py` — **14 cases** (6 Phase 22 synthetic corridor/honesty). Offline P@10 remains synthetic.

---

## 7. API contracts (resume / intelligence)

| Method | Path | Auth |
| --- | --- | --- |
| GET | `/api/v1/resumes/me` | Candidate |
| POST | `/api/v1/resumes` | Upload |
| POST | `/api/v1/resumes/from-template` | |
| GET/PUT | `/api/v1/resumes/facts` | Confirm facts |
| DELETE | `/api/v1/resumes/me` | Clears file + facts |
| GET | `/api/v1/me/intelligence` | intel snapshot |
| GET | `/api/v1/me/resume-intelligence?enrich=` | analyze_resume (+ optional LLM) |
| GET | `/api/v1/jobs/{id}/match` | match-1.0 + gap |

Employer talent views use scrubbed intelligence / completeness — must stay privacy-bound.

---

## 8. Mobile / web UX

**Mobile (`apps/mobile/app/resume/`):**
- `index` — manager (status, preview, download paths)
- `review` — upload + confirm toggles → PUT facts
- `builder` / `templates` / `preview`

**Gap:** no screen consumes `/me/resume-intelligence` (completeness, ATS notes, structured gaps). Career tab / assistant may surface completeness indirectly via API elsewhere, not a dedicated RQ product.

**Design source:** `design/screens/1-candidate/CResumes.dc.html` + edge cases (partial / unreadable / too big).

---

## 9. Privacy, deletion, tenancy

- Upload path: `{candidate_id}_{uuid}_{filename}` under upload root; delete unlinks only under root.
- Soft account delete / export exist elsewhere; resume DELETE clears master resume without deleting account.
- Employer discoverability default **off**.
- Autonomous apply snapshots resume hash; Phase 22 stale-resume policy — do not break.

---

## 10. Dependencies & licensing

| Library | License posture | Use |
| --- | --- | --- |
| pypdf | BSD | PDF text |
| python-docx | MIT | DOCX text |
| PyMuPDF | **Not used** (AGPL/commercial avoided) | — |
| Docling | Noted as future MIT layout option | Not integrated |
| ESCO / O*NET | **Not integrated** | V2 must record license before bundling snapshots |

Paid AI: founder deferred. `enrich_resume_analysis_with_llm` / gateway must stay optional and off without keys.

---

## 11. Tests & prior evaluation

| Suite | Role |
| --- | --- |
| `test_resume_workflow.py` | Upload parse + delete |
| `test_resume_parse_markdown.py` | Sofía H3 roles regression |
| `test_resume_mandatory.py` | Ready gate |
| `test_intelligence_api.py` | Intelligence endpoints |
| `test_matching_engine.py` | match-1.0 + eval cases |
| `test_profile_sanitize.py` / `test_fit_scrubbed.py` | Fairness scrubbing |
| Phase 21/22 | Must remain green |

**Prior QA (`docs/qa/RESUME_AI_ACCURACY.md`):** skill overlap ~65% on 5 personas; Sofía historically failed roles (fixed in parser tests). PDF/DOCX binary golden lightly covered. Ground-truth JSON exists for Sofía only (`ground_truth_parse.json`).

**Dataset size:** ≪ 100 labelled RQ cases. Cannot claim production hiring performance.

---

## 12. What V2 must preserve

1. Single Candidate resume model (no duplicate engine/table).  
2. Fact confirm → ready gate.  
3. Original file retention + download.  
4. match-1.0 marketplace ranking compatibility (versioned side-by-side for resume–job analysis).  
5. PROTECTED_KEYS and discoverability defaults.  
6. Deterministic path without paid LLM.  
7. Phase 21/22 autonomous apply contracts.  
8. Forward-only migrations if schema extensions needed.

---

## 13. Highest-impact gaps (ordered for V2)

1. **No Resume Quality Score** — completeness ≠ quality.  
2. **No evidence-backed skill graph** — keywords auto-`confirmed=True` from parser.  
3. **No taxonomy / aliases** — React vs React.js, transferable vs exact.  
4. **No chronology engine** — overlaps, FT/PT, projects vs employment.  
5. **No achievement rubric / recommendation objects** with accept/reject.  
6. **Weak extraction** for non-markdown layouts, tables, OCR.  
7. **Mobile not wired** to resume-intelligence API.  
8. **Evaluation** far below 100–200 labelled cases.  
9. **Match salary renormalization** can overstate fit when salary missing.  
10. **Parser/version provenance** incomplete for auditability.

---

## 14. Stop conditions observed

- No need for destructive migration to begin V2 design.  
- Dirty tree: extend via new modules/files; avoid reformatting unrelated uncommitted work.  
- ESCO/O*NET integration blocked until license + local snapshot decision (STEP 2).  
- No paid AI calls for V2 core.

---

## 15. Baseline artifact

Quantitative parse/completeness/match snapshot:  
`docs/operations/RESUME_INTELLIGENCE_V2_BASELINE.md`
