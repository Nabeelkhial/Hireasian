# Resume Intelligence V2 — Evidence Graph

**Status:** STEP 2 design only  
**Core path:** Candidate fact → evidence → canonical skill → occupation relevance

---

## 1. Purpose

Represent skills as **evidence-backed claims**, not keyword hits.

- A skill **mention** ≠ proficiency.  
- A **certification** ≠ demonstrated professional competence.  
- A **transferable inference** ≠ directly demonstrated skill.  
- Confidence ≠ proficiency rating.

---

## 2. Classifications

| Code | Meaning | May surface as “demonstrated”? |
| --- | --- | --- |
| `explicitly_claimed` | Listed in skills section / profile without role context | No (claimed only) |
| `demonstrated_employment` | Supported by employment responsibility/achievement text | Yes |
| `demonstrated_project` | Supported by project description | Yes (project-scoped) |
| `supported_education` | Coursework/degree context mentions skill | Weak support only |
| `supported_certification` | Credential names the skill/tool | Credential support only |
| `candidate_confirmed` | Candidate explicitly confirmed the claim (orthogonal flag) | Depends on base class |
| `inferred_transferable` | Related/transferable from demonstrated neighbours | **Never** as demonstrated |
| `not_evidenced` | Job/req skill with no candidate support | Gap |
| `ambiguous` | Text could mean multiple skills | Needs review |
| `contradictory` | Conflicting facts/dates/claims | Needs review |

`candidate_confirmed` is a **state on the edge**, not a replacement for source classification. A confirmed `explicitly_claimed` skill is still claimed, not automatically demonstrated.

---

## 3. Confidence model (separate axes)

| Axis | Range | Meaning |
| --- | --- | --- |
| `evidence_confidence` | 0–1 | How sure we are this text supports this skill id |
| `source_reliability` | discrete | `user_entered` > `resume` > `linkedin_import` > `ai_guessed` |
| `mapping_confidence` | 0–1 | Text/alias → canonical skill mapping quality |
| `candidate_confirmation` | enum | unreviewed / confirmed / rejected |

**Aggregation (design, thresholds TBD by evaluation):**

For skill S on candidate C:

1. Collect non-rejected evidence edges.  
2. Group by `dedupe_key` (one bullet → one edge per skill).  
3. `support_score = max(employment/project edges)` with soft boost if multiple **independent** roles (different `fact_ref` / date ranges), capped.  
4. Display buckets: `demonstrated` \| `claimed` \| `transferable` \| `unsupported` — never a fake 1–5 stars proficiency.

Thresholds for auto-accept vs review-required mappings must be set only after labelled eval (see evaluation plan). Until then, default: **exact/alias auto**; **related/transferable always review-labelled**.

---

## 4. Deduplication

**Problem:** One bullet can match many keyword aliases and inflate evidence.

**Rule:**

```
dedupe_key = hash(
  candidate_id,
  fact_ref | fact content hash,
  skill_id,
  normalize(supporting_text)
)
```

- Same bullet + same skill ⇒ one edge.  
- Same bullet + related skills ⇒ separate edges, but UI groups “from same evidence”.  
- Re-parse with same text ⇒ idempotent edges.

---

## 5. Contradiction & ambiguity

| Situation | Handling |
| --- | --- |
| Two roles with impossible overlapping exclusive FT claims | Chronology `ambiguity_state`; do not invent resolution |
| Skill claimed + candidate rejects | Edge `rejected`; excluded from demonstrated |
| Abbreviation maps to multiple skills (e.g. “AI”) | `ambiguous`; no auto demonstrated |
| Education lists tool never used in work | `supported_education` only |

---

## 6. Occupation relevance

```
demonstrated skills → occupation skill profile (ESCO/O*NET/HA)
                   → relevance explanation
                   → transferable suggestions (labelled)
```

Career Potential uses this graph; it must cite supporting skills and missing skills separately.

---

## 7. Five concrete examples

### Example 1 — Demonstrated employment

**Fact:** experience bullet — “Built FastAPI services and PostgreSQL schemas for payments.”  
**Edges:**

- `Python` — related (review) or demonstrated if Python also explicit elsewhere  
- `FastAPI` — `demonstrated_employment`  
- `PostgreSQL` — `demonstrated_employment`  
- `Payments domain` — related/domain tag, not a coding skill equivalence  

### Example 2 — Claimed only

**Fact:** skills section — “Leadership, React, Excel”  
**Edges:** each `explicitly_claimed`.  
If another bullet says “Implemented React checkout flows”, React upgrades to `demonstrated_employment`; Leadership stays claimed unless ownership language appears.

### Example 3 — Certification ≠ competence

**Fact:** “AWS Certified Cloud Practitioner”  
**Edge:** `supported_certification` for cloud fundamentals concepts — **not** `demonstrated_employment` for “designed multi-region production architecture” unless experience text supports it.

### Example 4 — Transferable inference

**Demonstrated:** CRM operations, customer onboarding, SQL reporting.  
**Inferred transferable:** Product Operations adjacency.  
**Presentation:** “May transfer toward Product Operations” with supporting skills listed; **must not** list Product Operations as a demonstrated skill.

### Example 5 — Contradiction / ambiguity

**Facts:** Role A “Full-time Engineer 2022–2024”; Role B “Full-time Engineer 2023–2025” same months; skills list “JS”; bullet “Maintained Java services”.  
**Handling:** Overlap → chronology ambiguity; `JS` claimed; `Java` demonstrated_employment; do not merge JS≡Java; do not double-count 2023–2024 months.

---

## 8. What the graph must never do

- Invent employers, metrics, or skills.  
- Use name/photo/demographics.  
- Count gaps as negative evidence.  
- Treat preferred job requirements as hard skill deficits without labelling preference.  
- Expose evidence snippets to employers without existing privacy gates.
