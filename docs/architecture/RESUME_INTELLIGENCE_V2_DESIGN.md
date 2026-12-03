# Resume Intelligence V2 — Architecture Design

**Status:** STEP 2 — design only (2026-12-02)  
**Inputs:** `RESUME_INTELLIGENCE_V2_EXISTING_SYSTEM_AUDIT.md`, `RESUME_INTELLIGENCE_V2_BASELINE.md`  
**Non-goal:** Implementation, schema migration, API shipping, taxonomy download into the app.

---

## 1. Design thesis

HireAsian already has a **single master resume** on `Candidate` (`resume_facts`, `resume_document`, original file). V2 adds an **additive intelligence layer** that:

1. Treats existing facts as the factual source of truth.  
2. Builds an **evidence graph** from facts → canonical skills → occupations.  
3. Produces **four separate scored products** (Quality, Job Match analysis, Readiness, Career Potential).  
4. Never replaces `match-1.0` marketplace ranking silently.  
5. Works **deterministically without paid LLM**.

```
                    ┌─────────────────────────────┐
                    │ Candidate (existing SoT)      │
                    │ resume_facts / document / file│
                    └──────────────┬────────────────┘
                                   │ fact_id / hash
           ┌───────────────────────┼───────────────────────┐
           ▼                       ▼                       ▼
   Chronology engine      Evidence graph builder    Fact enrichment
           │                       │                 (optional fields)
           │                       ▼
           │              Canonical skill registry
           │              (+ taxonomy mappings)
           │                       │
           └───────────┬───────────┴───────────┐
                       ▼                       ▼
              Analysis snapshot         Recommendation set
                       │
        ┌──────────────┼──────────────┬──────────────┐
        ▼              ▼              ▼              ▼
   Resume Quality  Job analysis*  App readiness  Career potential
   (new RQ-2.x)    (RJ-2.x side   (AR-2.x)       (CP-2.x)
                   channel; does
                   not mutate
                   match-1.0)
```

\*Job analysis is a **versioned side channel**. Marketplace Discovery continues to use `match-1.0` until an explicit product decision promotes a new ranker.

---

## 2. Component boundaries

| Component | Responsibility | Must not |
| --- | --- | --- |
| Parser (existing + future improvements) | Text extract + fact emission | Invent employers/dates/skills |
| Fact store (existing) | Candidate-owned confirmed/unconfirmed facts | Become a second resume body |
| Taxonomy pack (local snapshot) | ESCO/O*NET/HireAsian IDs, aliases, relations | Runtime dependency on external APIs |
| Evidence graph | Link facts → skills with classification | Treat mention as proficiency |
| Chronology | Non-overlapping duration traces | Penalise gaps; invent dates |
| Achievement analyser | Bullet rubric for RQ | Generate fake metrics |
| Scorers (RQ / RJ / AR / CP) | Separate contracts | Collapse into one score |
| Recommendation engine | Prioritised, reviewable actions | Auto-overwrite resume |
| Snapshot store | Reproducibility metadata | Store unprotected PII beyond need |

---

## 3. Versioning scheme

| Layer | Version string example | Bumps when |
| --- | --- | --- |
| Parser | `parser-2.0.0` | Extraction rules change |
| Taxonomy pack | `tax-esco-1.2.1+onet-31.0+ha-2026.12` | Snapshot pin changes |
| Evidence algorithm | `evidence-2.0.0` | Classification rules change |
| Chronology | `chrono-2.0.0` | Duration rules change |
| Resume Quality | `rq-2.0.0` | Weights/rubric change |
| Job analysis | `rj-2.0.0` | Separate from `match-1.0` |
| Application readiness | `ar-2.0.0` | Checklist rules change |
| Career potential | `cp-2.0.0` | Adjacency rules change |
| Analysis snapshot | Composite of above + fact hash | Any input/alg change |

Same inputs + same version bundle ⇒ same deterministic outputs.

---

## 4. Compatibility constraints (non-negotiable)

| Constraint | Design response |
| --- | --- |
| Single resume model | Intelligence tables/JSON **reference** facts; do not fork resume body |
| Fact confirmation flow | V2 recommendations require candidate accept before mutating facts |
| `PROTECTED_KEYS` | Excluded from all scorers and ranking views |
| `match-1.0` | Unchanged; RJ-2.x is additive / opt-in for explanations |
| Phase 21/22 | Snapshots use resume hash; stale policy remains |
| No paid AI | Deterministic core authoritative; LLM optional later, grounded only |
| Dirty working tree | Prefer new modules/docs; no drive-by refactors |

---

## 5. Known defect (recorded, not fixed in Step 2)

**`missing_salary` → overall match score 100** via dimension renormalisation when salary data is absent (`match-1.0`).

**Future fix design (Step 3+):** keep unavailable dimensions out of the average **and** surface a hard `data_limitations` flag that caps displayed confidence; add regression asserting missing salary never increases overall vs an otherwise identical job with disclosed incompatible salary. **Do not change weights in Step 2.**

---

## 6. Taxonomy strategy (summary)

**Recommended: Option C — Hybrid**

- HireAsian canonical skill/occupation IDs = stable internal vocabulary.  
- ESCO v1.2.1 (pinned local snapshot) = primary multilingual reference.  
- O*NET 31.0 (pinned local snapshot) = complementary occupational detail / transferable-skills structure.  
- Unmapped emerging skills remain first-class HireAsian concepts.  
- No default runtime ESCO/O*NET API dependency.

Full licensing: `docs/research/RESUME_TAXONOMY_LICENSING_REGISTER.md`.

---

## 7. Migration strategy (recommendation only)

**Phase M0 (Step 3 start):** Implement algorithms as pure functions over existing `resume_facts` + optional in-memory taxonomy fixtures — **zero migration**.

**Phase M1:** Optional forward migration adding:

- `resume_analysis_snapshots` (JSON outputs + version pins)  
- `skill_evidence` rows **or** snapshot-embedded evidence graph  
- Reference data tables for canonical skills / mappings (global, non-tenant)

Prefer **snapshot-first** storage for V2 MVP (recomputable) so candidate delete/export remains simple. Materialised evidence tables only if query patterns demand them.

Never rewrite historical `resume_facts` destructively; additive optional keys only if mobile-compatible.

---

## 8. Document index

| Doc | Topic |
| --- | --- |
| `RESUME_INTELLIGENCE_V2_DATA_MODEL.md` | Conceptual entities |
| `RESUME_INTELLIGENCE_V2_EVIDENCE_GRAPH.md` | Evidence classifications |
| `RESUME_TAXONOMY_LICENSING_REGISTER.md` | ESCO/O*NET licence research |
| `RESUME_INTELLIGENCE_V2_API_CONTRACT.md` | Future APIs |
| `RESUME_INTELLIGENCE_V2_FAIRNESS_PRIVACY.md` | Fairness/privacy |
| `RESUME_INTELLIGENCE_V2_STEP_2_DECISIONS.md` | Decisions & open questions |

---

## 9. Explicit non-claims

This design does not claim world-class quality scores, production hiring prediction, or that ESCO/O*NET fully represent Pakistan/GCC/SEA labour markets. Evaluation must precede quality claims.
