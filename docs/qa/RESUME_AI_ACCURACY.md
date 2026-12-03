# Resume AI / Parse Accuracy

**Parser:** `cv.parse` workflow via `ai_gateway` (offline structured extraction on upload)  
**Samples:** `fixtures/personas/*/cv.md`  
**Raw results:** `docs/qa/evidence/resume_accuracy_samples.json`

## Method

1. Create unique `qa.acc.{persona}@example.com` account.  
2. Upload persona `cv.md`.  
3. Compare extracted skill-like facts to persona.json skills (case-insensitive overlap).  
4. Confirm all facts; record `resume_status`.

## Results

| Persona | Facts | Skill overlap | After confirm | Notes |
| --- | --- | --- | --- | --- |
| aisha-rahman | 9 | 1/3 | ready | Partial skill naming (“stakeholder” vs “stakeholder management”) |
| arjun-patel | 10 | 3/4 | ready | Strong engineer CV |
| mei-lin-tan | 12 | 4/5 | ready | Strong PM CV |
| sofia-reyes | 4 | 1/2 | **draft** | **No role facts** despite Experience section — FAIL |
| yuki-nakamura | 7 | 2/3 | ready | Designer CV |

**Skill overlap rate (aggregate):** 11 / 17 ≈ **65%** exact-ish matches (under-counting synonyms).

## Hallucination check

- Tailor package (`tailor_application.py`) builds cover letter **only** from confirmed facts + job title/company — no invented employers observed in API packages.  
- Upload path labels AI-guessed lines; employers only get confirmed facts (product rule).  
- Sofía failure is **under-extraction**, not hallucination.

## Formats

| Format | Tested live | Result |
| --- | --- | --- |
| `.md` / text | Yes | PASS parse (except Sofía roles) |
| `.pdf` binary golden | Download path verified PDF magic; complex OCR PDF | NOT TESTED / scanned → expected unreadable message in code |
| `.docx` | Code allows | NOT TESTED this run |
| Password PDF / corrupt | Code paths | NOT TESTED |
| Oversized | Yes | PASS 422 too_large |
| Unsupported ext | Yes | PASS 422 |

## Ground-truth gap

Persona JSON skills are preference tags; CVs use slightly different phrasing. Recommend a dedicated ground-truth JSON per CV with expected `kind`/`value` for regression scoring.
