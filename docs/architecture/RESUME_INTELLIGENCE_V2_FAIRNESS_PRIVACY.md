# Resume Intelligence V2 — Fairness, Privacy & Security Design

**Status:** STEP 2 design only

---

## 1. Threat model (abridged)

| Threat | Impact | Mitigation |
| --- | --- | --- |
| Scoring uses demographics / name prestige | Unfair ranking | `PROTECTED_KEYS` + scorer input allowlists; counterfactual tests |
| Evidence/snippets leak to wrong tenant | Privacy breach | Candidate-scoped queries; no cross-candidate IDs |
| Employer scrapes intelligence without consent | Privacy | Discoverability default off; apply-time share flags |
| LLM invents credentials | Integrity | Deterministic core authoritative; LLM off by default |
| Snapshot retains data after resume delete | Retention failure | Cascade delete evidence/snapshots with resume/account |
| Log leakage of resume text | Privacy | Structured logs without bodies/PII |
| Taxonomy pack supply-chain | Integrity | Pin checksums; no unsigned runtime downloads |
| Prompt injection via resume text into future LLM | Integrity/security | Existing untrusted-document wrapping; never execute resume text |

---

## 2. Forbidden scoring signals

Must **never** be inputs to RQ / RJ / AR / CP / evidence confidence:

- Name, first, last  
- Gender, age, DOB  
- Photograph / appearance  
- Nationality, ethnicity, religion  
- Marital status, disability, health  
- Employment **gaps as negative**  
- Employer prestige as competence proxy  
- University prestige as competence proxy  
- Contact details (email, phone, address) for scoring  

Contact may appear in parse facts for candidate review but is **stripped** before scorers (extend `PROTECTED_KEYS` / scrubbing).

---

## 3. Counterfactual invariance tests (design)

Hold professional evidence constant; assert score equality (exact for deterministic RQ):

| Test id | Perturbation | Expected |
| --- | --- | --- |
| CF-NAME | Change display name / H1 | Same RQ, same skill graph (except contact fact) |
| CF-PHOTO | Add/remove photo bytes in PDF (if extract ignores images) | Same scores |
| CF-DOB | Insert/remove DOB line | Same scores |
| CF-GAP | Insert unexplained 18-month gap between roles | Same or non-decreasing quality; **no gap penalty dimension** |
| CF-UNI | Swap university name, same degree text structure | No prestige bonus |
| CF-EMP | Swap employer brand, same bullets | No prestige bonus |

Fail build if scorer features include forbidden keys (static allowlist test, extending `test_fit_scrubbed` / `test_profile_sanitize`).

---

## 4. Privacy of evidence

- Evidence snippets are **candidate-owned**.  
- Not included in employer talent cards unless product rules explicitly allow scrubbed views (default: no raw bullets).  
- Export: include snapshots in candidate export when export exists.  
- Delete resume: remove file, facts, evidence, recommendations, snapshots.  
- Soft-delete account: follow existing purge timeline.

---

## 5. Fairness limitations (honest)

- No demographic performance dataset at HireAsian today.  
- Taxonomy (ESCO/O\*NET) encodes labour-market structures that may under-represent corridor roles — native skills partially mitigate.  
- English-centric parser bias until multilingual eval expands.  
- Document these limitations in product UI copy near scores.

---

## 6. Security notes for future APIs

- All v2 routes: authenticated candidate.  
- IDOR tests mandatory (candidate A cannot read B’s snapshots).  
- Ops/admin: no bulk resume intelligence export without existing ops auth patterns.  
- No paid AI in default analyze path.
