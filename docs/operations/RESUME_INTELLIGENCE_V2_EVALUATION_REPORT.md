# Resume Intelligence V2 — Evaluation report (Step 3)

**Dataset:** `services/api/tests/fixtures/resume_intelligence_v2/labelled_cases.json`  
**Version:** `ri-eval-2026.12.step3`  
**Size:** **36** synthetic labelled cases  
**Labelling:** Author-written expectations (synthetic) — **not** dual-reviewed production resumes  

---

## Composition

Includes early/senior, SWE/PM/sales/finance/marketing/ops/design, freelancers/projects, career changers, concurrent roles, gaps, sparse, unicode contact, cert-only, education, React alias, related≠equivalent, missing/year dates, unmapped skills, corridor tags (PK/AE/SG/PH/IN/MY), duplicate bullets.

---

## Measured proxies (local, 2026-12-02)

| Metric | Result | Notes |
| --- | --- | --- |
| Cases | 36 | |
| `min_demonstrated` proxy hit rate | **1.00** (on cases that declare the expectation) | Soft recall proxy — not gold-standard P/R |
| RQ scored (non-null) | 32 / 36 | Sparse/insufficient → null |
| Mean RQ (scored) | **52.6** | Synthetic only |
| Reproducibility | Pass (same facts → same RQ) | Unit tested |
| Related≠equivalent (JS/React) | Pass | Unit tested |
| Cert ≠ demonstrated | Pass | Unit tested |
| Gap non-penalty | Pass (gap score ≥ contiguous − 5) | Unit tested |
| Contact counterfactual | Pass | Unit tested |

**Do not claim world-class accuracy** from 36 synthetic fixtures.

---

## Known error modes

- Under-extraction when bullets lack taxonomy lexicon terms.  
- Fuzzy containment synonym tier may need review (`needs_review`).  
- Transferable hints are curated, not general occupation inference.  
- Multi-column PDF issues remain at parser layer (out of Step 3 scope).

---

## Next eval steps (future)

Gold skill spans; dual annotation; ≥100 cases; true precision/recall; multilingual layouts; PDF/DOCX binaries.
