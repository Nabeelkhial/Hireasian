# Resume Intelligence V2 — Conceptual Data Model

**Status:** STEP 2 design only — no physical tables or migrations.

**Principle:** `Candidate.resume_facts` / `resume_document` / original file remain the factual source of truth. New entities are an **intelligence overlay**.

---

## 1. What stays embedded in `resume_facts`

Keep (and optionally extend additively) on each fact dict:

| Field | Keep in facts? | Notes |
| --- | --- | --- |
| `kind`, `value`, `text`, `section` | Yes | Core fact |
| `source`, `confirmed`, `evidence` | Yes | Existing provenance |
| Optional future: `fact_id` (uuid) | Prefer yes | Stable reference for evidence edges |
| Optional: `parser_version`, `char_start`, `char_end` | Prefer yes | Extraction provenance without new table |
| Optional: `normalized_dates` | Defer | Chronology engine can compute into snapshot |
| Canonical skill IDs | **No** | Live in evidence/mapping layer |
| Quality scores | **No** | Live in analysis snapshot |
| Taxonomy URIs | **No** | Live in mapping registry |

**Do not duplicate** full resume text or employer-facing packages into taxonomy tables.

---

## 2. Entity catalogue

### A. `CanonicalSkill` (V2 necessary)

| | |
| --- | --- |
| **Purpose** | Stable HireAsian skill vocabulary independent of ESCO/O*NET churn |
| **PK** | `skill_id` (`ha_skill_*` opaque string) |
| **Fields** | `canonical_name`, `description`, `category`, `status` (active/deprecated), `created_in_pack`, `retired_in_pack` |
| **Relations** | aliases; related_to; exact_equivalent_of; taxonomy_mappings |
| **Indexes** | unique(`canonical_name` normalized); GIN/trgm on aliases (impl detail) |
| **Unique** | `skill_id`; one preferred name per active skill |
| **Privacy** | Global reference data — no candidate PII |
| **Retention** | Versioned packs; deprecate don’t delete if referenced by snapshots |
| **V2** | Necessary (start with seed + unmapped auto-mint) |

**Aliases:** `{ alias, language, kind: exact\|abbrev\|common_misspelling, confidence }`

**Related concepts:** `{ related_skill_id, relation: related\|parent\|child\|broader\|narrower, confidence, reviewed }`

**Exact equivalence:** internal merge edges (`React` ≡ `React.js`) — never collapse related-only pairs.

---

### B. `TaxonomyMapping` (V2 necessary)

| | |
| --- | --- |
| **Purpose** | Explicit external concept bindings with attribution |
| **PK** | `mapping_id` |
| **FK** | `skill_id` → CanonicalSkill **or** `occupation_id` → CanonicalOccupation |
| **Fields** | `taxonomy` (`esco`\|`onet`\|`ha_native`), `external_id` / URI, `external_label`, `taxonomy_version`, `language`, `relationship` (`exact`\|`close`\|`broader`\|`narrower`\|`related`), `mapping_confidence` 0–1, `review_status` (`auto`\|`reviewed`\|`rejected`), `attribution_note` |
| **Indexes** | (`taxonomy`, `external_id`, `taxonomy_version`); (`skill_id`) |
| **Unique** | (`taxonomy`, `external_id`, `taxonomy_version`, `skill_id`, `relationship`) |
| **Privacy** | Reference data |
| **Retention** | Pin with taxonomy pack; keep historical versions for reproducibility |
| **V2** | Necessary for ESCO/O*NET; native skills may have null mappings |

---

### C. `SkillEvidence` (V2 necessary — may embed in snapshot first)

| | |
| --- | --- |
| **Purpose** | Evidence-backed claim that a candidate has a skill |
| **PK** | `evidence_id` |
| **FK** | `candidate_id`; `skill_id`; `fact_ref` (index into resume_facts / `fact_id`) |
| **Fields** | `source_type` (employment\|project\|education\|certification\|declared\|summary\|other), `supporting_text` (snippet, bounded length), `role_context`, `date_range_start/end` (nullable, precision), `classification` (see evidence graph), `evidence_confidence`, `source_reliability`, `candidate_confirmation` (`unreviewed`\|`confirmed`\|`rejected`), `parser_version`, `algorithm_version`, `dedupe_key` |
| **Indexes** | (`candidate_id`, `skill_id`); (`candidate_id`, `classification`); unique(`candidate_id`, `dedupe_key`) |
| **Unique** | Dedupe key prevents multi-count of same bullet→skill |
| **Privacy** | **Candidate PII-adjacent** — snippets from resume; tenant-isolated; deleted with resume/account |
| **Retention** | Follow candidate deletion/export; not shared with employers without discoverability/apply rules |
| **V2** | Necessary; MVP may store inside `AnalysisSnapshot.evidence_graph` JSON |

---

### D. `CanonicalOccupation` (V2 partial — seed families)

| | |
| --- | --- |
| **Purpose** | Role families for career potential & chronology relevance |
| **PK** | `occupation_id` (`ha_occ_*`) |
| **Fields** | `canonical_title`, `role_family`, `description`, `status` |
| **FK mappings** | TaxonomyMapping to ESCO occupation URI / O*NET-SOC |
| **Related skills** | M:N with relation strength + essential/optional |
| **Indexes** | `role_family`; unique title normalized |
| **Privacy** | Reference data |
| **V2** | Seed top families; full ESCO occupation import can be staged |

---

### E. `ExperienceInterval` (chronology — V2 necessary as computed artifact)

| | |
| --- | --- |
| **Purpose** | Structured employment/project intervals with calculation trace |
| **PK** | `interval_id` |
| **FK** | `candidate_id`; `fact_ref` (role/experience fact) |
| **Fields** | `interval_kind` (employment\|project\|internship\|contract\|freelance\|volunteer\|education\|unknown), `employment_type` (ft\|pt\|unknown), `start`, `end`, `precision` (year\|month\|day\|unknown), `is_current`, `overlap_group_id`, `months_credited`, `months_calendar`, `ambiguity_state`, `trace` (JSON steps) |
| **Indexes** | (`candidate_id`, `start`) |
| **Privacy** | Candidate-owned |
| **V2** | Computed into snapshot; persist only if needed for UI history |

**Rules (see chronology section in design decisions):** no invented dates; no gap penalty; projects ≠ employment; overlaps not double-counted for FT.

---

### F. `AnalysisSnapshot` (V2 necessary)

| | |
| --- | --- |
| **Purpose** | Reproducible analysis output for a candidate (and optional job) |
| **PK** | `snapshot_id` |
| **FK** | `candidate_id`; optional `job_id` |
| **Fields** | `facts_hash`, `parser_version`, `taxonomy_pack_version`, `evidence_version`, `chrono_version`, `rq_version`, `rj_version`, `ar_version`, `cp_version`, `created_at`, `outputs` (JSON: scores, explanations, recommendations, evidence graph digest), `insufficient_evidence` bool |
| **Indexes** | (`candidate_id`, `created_at` desc); (`facts_hash`, algorithm bundle) |
| **Unique** | Optional unique on (`candidate_id`, `facts_hash`, version_bundle) for idempotent recompute |
| **Privacy** | Candidate-owned; never expose to other candidates/employers without rules |
| **Retention** | Keep N recent + on-demand; purge with account/resume delete |
| **V2** | Necessary for UI + reproducibility |

---

### G. `Recommendation` (V2 necessary — embeddable)

| | |
| --- | --- |
| **Purpose** | Prioritised, candidate-controllable improvements |
| **PK** | `recommendation_id` |
| **FK** | `snapshot_id`; `candidate_id` |
| **Fields** | `priority`, `category`, `problem`, `why`, `evidence_refs[]`, `suggested_action`, `example_rewrite` (nullable, no invented metrics), `requires_confirmation`, `effort`, `status` (`open`\|`accepted`\|`edited`\|`rejected`), `candidate_response_at` |
| **Privacy** | Candidate-owned |
| **V2** | Necessary |

---

## 3. Entity relationship (conceptual)

```
CanonicalSkill ←── TaxonomyMapping ──→ ESCO / O*NET concepts
       ↑
SkillEvidence ──→ resume_fact (on Candidate)
       │
       └── Candidate
              │
ExperienceInterval ──→ role/experience facts
              │
AnalysisSnapshot ──→ Recommendation
              └── optional Job (for RJ only)
CanonicalOccupation ←── related skills ──→ CanonicalSkill
```

---

## 4. Indexing & constraints summary

| Concern | Approach |
| --- | --- |
| No duplicate evidence | `dedupe_key = hash(candidate_id, fact_ref, skill_id, supporting_text_norm)` |
| No silent fact mutation | Recommendations never write facts without PUT `/resumes/facts` (or future confirm endpoint wrapping it) |
| Taxonomy drift | Snapshots pin `taxonomy_pack_version`; old mappings retained |
| Employer isolation | Evidence/snapshots never joined into employer talent queries unless discoverability + product rules allow scrubbed views |

---

## 5. Deferred (explicitly not required for first V2 ship)

- Full multi-language ESCO label store for all 28 languages (start EN + selected corridor languages).  
- Live ESCO/O*NET web APIs.  
- Separate document store for every OCR page image.  
- Graph database.  
- Replacing `resume_document` structure.
