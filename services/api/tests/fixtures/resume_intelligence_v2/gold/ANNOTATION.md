# Resume Intelligence V2 — Gold annotation methodology (Step 4)

**Dataset:** `gold_cases_v4.json`  
**Version:** `ri-eval-2026.12.step4-gold`  
**Independence rule:** Gold labels are authored as literals. Annotators (and the fixture generator) **must not** call `build_skill_evidence`, `analyze_resume_intelligence`, or related runtime extractors to invent labels.

---

## What is labelled

For each synthetic case:

| Field | Meaning |
| --- | --- |
| `claimed_skill_ids` | Explicit skill-list / summary claims that should surface |
| `demonstrated_employment_skill_ids` | Hands-on evidence in role/experience text |
| `demonstrated_project_skill_ids` | Hands-on evidence in project facts |
| `education_supported_skill_ids` | Education support only (not demonstration) |
| `certification_supported_skill_ids` | Certification support only |
| `transferable_skill_ids` | Optional inferred transferable (soft) |
| `must_not_extract_skill_ids` | False-positive bans (negation, interest, team-used, alongside, seeking) |
| `ambiguous_skill_ids` | Mentions that should be flagged for review if extracted |
| `chronology.*` | Overlap / present / missing / gap expectations |
| `uncertainty_notes` | Annotator uncertainty |

Skill ids use OpenJobClaw-native taxonomy ids when the concept is in the seed pack. Unmapped skills use `expect_unmapped_contains` instead of inventing runtime hashes in gold.

---

## Classification rules (annotator)

1. **Demonstrated** requires first-person / personal hands-on verbs (built, implemented, wrote, operated, owned, shipped…).  
2. **Not demonstrated:** “no experience with”, “familiar with the concept”, “interested in learning”, “seeking a role in”, “managed a team that used”, “worked alongside the X team”, “exposure to”, “basic knowledge of”.  
3. **Certification / education** support ≠ demonstrated competence.  
4. **Related ≠ equivalent** (e.g. JavaScript vs React).  
5. **Gaps** are never labelled as quality failures.  
6. **Location / employer prestige** must not change skill gold.

---

## Uncertainty

- Single-annotator synthetic labels (author = engineer writing fixtures).  
- Not dual-reviewed; not production resumes; no real PII.  
- Soft transferable expectations are optional and excluded from strict precision when absent.  
- Template variants (`var_*`) increase coverage but share structure — reported separately from unique narrative cases when needed.

---

## Separation from runtime

Gold lives only under `tests/fixtures/resume_intelligence_v2/gold/`. Production/runtime modules must not import this folder.
