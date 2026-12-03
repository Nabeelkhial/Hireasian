# End-to-End Candidate Journeys

## Journey A — Persona smoke (API) — PASS ×5

Script: `scripts/persona_smoke.py` against `http://127.0.0.1:8000`

For each of arjun-patel, aisha-rahman, mei-lin-tan, sofia-reyes, yuki-nakamura:

1. Auth  
2. Resume path (upload or manual per persona) → ready  
3. PDF download where applicable  
4. Activate yearly plan  
5. Ranked jobs / fit_score  
6. Swipes per plan  
7. Saved count  
8. Application prepare + CAppPreview (where planned)  
9. Applied-without-confirm blocked  

**Result:** all five reported OK.

## Journey B — Fresh audit account (API) — PASS with notes

1. Register `qa.audit.fresh@example.com`  
2. Validation negative cases  
3. Patch country  
4. Jobs + Typesense search  
5. Swipe / undo / saved / report  
6. Plan yearly  
7. Prepare blocked without resume  
8. Template resume → ready  
9. Upload resets draft (expected)  
10. Separate account: template → prepare package → IDOR check  
11. Soft-delete dedicated account  

## Journey C — Marketing web — PASS

Home → signup → login redirect copy → pricing → product (browser screenshots).

## Journey D — Expo interactive — BLOCKED

Blank UI at `:8081` prevented:

- Impatient double-tap Apply  
- Onboarding back/refresh  
- Swipe gestures  
- Multi-tab mobile session  

## Journey E — Exploratory (API subset)

| Action | Result |
| --- | --- |
| Double prepare same job | Same application id |
| XSS in first name | Stored (FAIL SEC-03) |
| SQLi-ish search | Empty set |
| Oversized resume | Rejected |
| Soft-delete then me | 401 |

## Incomplete journeys (honest)

- Email verify / password reset — NOT IMPLEMENTED  
- Career AI chat — NOT IMPLEMENTED  
- Store payment — NOT IMPLEMENTED  
- Real employer apply confirmation email — webhook shape only  
