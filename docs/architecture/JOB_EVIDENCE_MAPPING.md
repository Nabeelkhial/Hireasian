# Job evidence mapping (`evidence-map-1.0.0`)

Maps each extracted job requirement to candidate Resume Intelligence V2 evidence.

## Inputs

- Requirement list (`req-extract-1.0.0`)
- RI skill evidence graph (`build_skill_evidence`) + candidate skill reviews (`confirm` / `reject`)
- Resume facts (for education/cert/experience non-skill overlaps)

## Classifications

| Classification | Meaning |
| --- | --- |
| `demonstrated_employment` | Exact skill with employment demonstration |
| `demonstrated_project` | Exact skill with project demonstration |
| `explicitly_claimed` | Exact skill claimed only |
| `supported_education` | Education support — not practical proof |
| `supported_certification` | Certificate support — not practical proof |
| `transferable_evidence` | Transferable / inferred — explicitly labelled |
| `partial_evidence` | Related skill or weak overlap — **not** an exact match |
| `no_evidence_found` | No supporting evidence on the resume |
| `ambiguous_or_conflicting` | Unmapped requirement or constraint needing human check |

## Hard rules

- No evidence found **does not** mean the candidate lacks the skill.
- Certification / education **does not** prove practical competence.
- Related skills **do not** become exact matches (`relationship_type: related|transferable`).
- Transferable evidence stays labelled.
- Candidate-rejected skills map to `no_evidence_found` / rejected relationship.
- Job title alone never proves a skill.
- Work authorisation / nationality never inferred.

## Output per requirement

```json
{
  "requirement_id": "…",
  "mapping": {
    "version": "evidence-map-1.0.0",
    "classification": "demonstrated_employment",
    "relationship_type": "exact",
    "explanation": "…",
    "confidence": 0.9,
    "candidate_evidence": [{ "supporting_text": "…", "source_type": "…" }],
    "note": "Confidence is not proficiency"
  }
}
```

## Coverage (`coverage-1.0.0`)

Aggregates mappings into mandatory vs preferred denominators with separate demonstrated / claimed / partial / transferable / not_evidenced fractions.  
`overall_jsri_score` is always `null`.
