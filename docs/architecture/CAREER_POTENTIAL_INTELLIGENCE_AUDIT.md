# Career Potential Intelligence (CPI) — Existing System Audit

**Step:** 7 · **Date:** 2026-12-02  
**Decision:** Proceed — no major architectural stoppers if constraints below are respected.  
**Paid AI / ESCO-O*NET import:** none  

## Product separation (must preserve)

| Product | Version | CPI interaction |
| --- | --- | --- |
| Resume Quality | `rq-2.0.0` | Read-only context; never merge scores |
| Resume Intelligence V2 | `ri-v2.1.2` | **Primary input** — evidence graph + facts fingerprint |
| match-1.0 | frozen | Unchanged; not a CPI output |
| JSRI | `rj-2.0.0` | Separate job-scoped product |
| Tailoring | `tailor-1.0.0` | Separate application document versions |
| Career assistant | `/assistant/chat` | **Must not replace** — conversational UX stays |
| CPI | `cp-2.0.0` | New additive layer |

## Reusable components

| Component | Path | CPI use |
| --- | --- | --- |
| `facts_fingerprint` | `resume_intelligence_v2/analyze.py` | Snapshot idempotency |
| `build_skill_evidence` | `resume_intelligence_v2/evidence.py` | Demonstrated/claimed/transferable skills |
| `normalize_skill_term` | `resume_intelligence_v2/normalize.py` | Requirement mapping |
| HA taxonomy pack | `resume_intelligence_v2/taxonomy.py` | Skill SoT (`tax-ha-native-2026.12.02.s4`) |
| Snapshot service pattern | `resume_intelligence_v2/service.py` | Copy for CPI snapshots |
| `confirmed_facts` / `normalize_facts` | `profile/facts.py` | Roles, education, certs |
| Evidence classifications | `evidence.py` | Same strings; no parallel enum |

## Taxonomy status

| Layer | Status |
| --- | --- |
| Skills (`ha_skill_*`) | Implemented native pack |
| Occupations (`ha_occ_*`) | **Missing in code** — design only; CPI ships **native occupation seed** in-module |
| ESCO / O*NET | Adapter stubs only; import **blocked** pending licensing |

## Career assistant overlap

- Tab **AI Career** (`apps/mobile/app/(tabs)/career.tsx`) → chat only.
- CPI UI: Profile / dedicated Career Potential routes — link from profile + career tab banner; **do not** remove chat.

## Conflicts checked

| Risk | Outcome |
| --- | --- |
| Duplicate skill models | Avoided — reuse RI taxonomy |
| Merge with match/RQ/JSRI scores | Forbidden |
| Hire-probability framing | Forbidden |
| ESCO runtime import | Deferred / blocked |
| Overwrite resume facts | Forbidden — plans are additive |
| Phase 21/22 breakage | CPI additive only |

## Recommended design (this step)

- Engine `cp-2.0.0`, API `/api/v1/me/career-potential/v2*`
- Tables: `career_potential_snapshots`, `career_development_plans` (JSON milestones/history)
- Native occupation + pathway seed (illustrative, versioned) — not ESCO redistribution
- Next migration: `20261202_0027`

## Stop conditions (none triggered)

No conflict requires stopping Step 7. Proceed with native occupation seed and additive APIs.
