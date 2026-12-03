# Resume Quality scoring methodology — `rq-2.0.0` (retained in Step 4)

**Product:** Resume Quality (document evidence quality)  
**Not:** candidate worth, employability, match-1.0, or intel-1.0 completeness  
**Engine companion:** `ri-v2.1.0` / evidence `evidence-2.1.0` (extraction hardened; RQ weights unchanged)

---

## Step 4 calibration decision

Controlled pairs on synthetic resumes:

| Pair | Result |
| --- | --- |
| Prestige employer name change | RQ **invariant** |
| Keyword stuffing skill list | RQ **did not inflate** (≤ baseline + 3) |
| Clearer evidence + structure | RQ **increased** |
| Employment gap vs continuous | Gap **not penalised** on chronology dimension |

**Conclusion:** Weight/threshold changes were **not justified**. Ruleset remains **`rq-2.0.0`**.

---

## Weights (sum = 100)

| Dimension | Max |
| --- | ---: |
| content_completeness | 20 |
| achievement_specificity | 15 |
| evidence_strength | 20 |
| role_project_clarity | 15 |
| skills_evidence_quality | 15 |
| readability_structure | 10 |
| date_chronology_consistency | 5 |

Weights live in `modules/resume_intelligence_v2/quality.py` (`WEIGHTS`).

---

## Behaviour

- Overall score = sum of dimension scores (rounded), or **`null`** if facts &lt; 2 (insufficient evidence).  
- Missing optional sections → recommendations, not “failure of the person”.  
- Digits in bullets may increase specificity **only if present in candidate text**.  
- Employment **gaps never reduce** chronology score. Overlaps may reduce clarity slightly.  
- No prestige, demographics, contact, or match-1.0 inputs.

---

## Outputs per dimension

`score`, `max`, `explanation`, `evidence_refs`, `recommendations`, `limitations`, `unavailable`

---

## Limitations

- Heuristic achievement detection (verb/digit cues).  
- Skill demonstration depends on taxonomy seed coverage + text mention.  
- Synthetic gold (Step 4 n=120) ≠ production hiring validation.  
- English-centric seed aliases.  
- Related co-extractions (e.g. APIs near FastAPI) can affect evidence_strength without meaning prestige bias.

## Attribution

Taxonomy pack `tax-ha-native-2026.12.02.s4`. ESCO/O*NET not imported; acknowledgement strings reserved in `taxonomy_meta()`.
