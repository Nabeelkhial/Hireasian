# Resume Intelligence V2 — Extraction rules (Step 4)

**Evidence version:** `evidence-2.1.0`  
**Engine:** `ri-v2.1.0`  
**Taxonomy pack:** `tax-ha-native-2026.12.02.s4` (native seed only; ESCO/O*NET not imported)

---

## Source of truth

- Authoritative content remains `Candidate.resume_facts` (+ optional `resume_text`).  
- Analysis snapshots are derived, versioned, and never silently rewrite facts.  
- Candidate skill reviews attach to snapshots (`skill_reviews`), not facts.

---

## Skill mention extraction

1. **Declared skills** (`kind=skill|skills`): split on commas/`and`; map via native taxonomy (exact, alias, synonym tiers).  
2. **Free text** (experience/role/project/education/cert/summary): scan for taxonomy names/aliases.  
3. **Unmapped** terms remain first-class (`ha_skill_unmapped_*`).

### Must not become demonstrated (or extracted from free text)

Local negation and non-hands-on clauses, including:

| Pattern class | Example |
| --- | --- |
| Negation | “no experience with React”, “no React mentioned” |
| Concept-only | “familiar with the concept of Kubernetes” |
| Learning interest | “interested in learning Rust”, “want to learn …” |
| Job seeking | “seeking a role in cybersecurity” |
| Team attribution | “managed a team that used Python”, “my team used …” |
| Adjacent team | “worked alongside the Java team”, “collaborated with the React team” |
| Weak exposure | “exposure to …”, “basic knowledge of …” |

Implementation: `modules/resume_intelligence_v2/evidence.py` (`_is_negated_mention`, `_is_non_hands_on_mention`).

Parser keyword hints (`resume_parse.SKILL_HINTS`) apply the same non-claim window so interest language does not invent skill facts.

---

## Evidence classification

| Classification | Typical source | Bucket |
| --- | --- | --- |
| `explicitly_claimed` | skills list / summary | claimed |
| `demonstrated_employment` | role/experience hands-on | demonstrated |
| `demonstrated_project` | project facts | demonstrated |
| `supported_education` | education | supported_not_demonstrated |
| `supported_certification` | cert | supported_not_demonstrated |
| `inferred_transferable` | curated hints | transferable_inferred (never demonstrated) |

**Related ≠ equivalent.** JavaScript does not imply React.

---

## Deduplication

`dedupe_key = hash(candidate, skill_id, classification, supporting_text_norm)` collapses identical repeated bullets.

---

## Chronology

- Month/year/present parsing; missing dates → ambiguity, not invented fills.  
- Overlaps detected; **gaps never penalised** in Resume Quality.  
- Version: `chrono-2.0.0` (unchanged in Step 4).

---

## Parser limitations (exposed, not invented)

`layout_limitations_from_text` may emit:

- `empty_or_unreadable_text`  
- `multi_column_or_table_markers_detected`  
- `repeated_header_footer_block_detected`  
- `sparse_extracted_text`  

Attached on analysis payloads as `parser_limitations`. Incomplete parses must surface limitations rather than fabricate facts. OCR not added.
