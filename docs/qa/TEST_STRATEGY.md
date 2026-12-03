# Test Strategy

## Goals

Prove whether HireAsian candidate capabilities work against the **running** stack, not against design intent alone.

## Environments

1. **Primary:** Docker API on `:8000` + Postgres/Redis/Typesense  
2. **Marketing:** Next.js `:3000`  
3. **Candidate UI:** Expo `:8081` — interactive automation **BLOCKED** this run → API + unit + persona smoke substitute

## Frameworks preferred

| Layer | Tool | Notes |
| --- | --- | --- |
| API contract / regression | pytest + TestClient | Existing suite |
| Live API audit | `scripts/qa_live_api_audit.py` | Auth, resume, apply, security |
| Persona journeys | `scripts/persona_smoke.py` + `fixtures/personas/*` | 5 synthetic candidates |
| Mobile pure logic | vitest | deck, validation, countries |
| Browser | Cursor browser MCP | Web marketing verified; Expo blank |
| Playwright | Not installed | Deferred — Expo blank would block anyway |

## Fixtures / personas

Synthetic only (see `fixtures/personas/README.md`):

1. Fresh graduate / incomplete — Sofía Reyes (manual path)  
2. Junior — Aisha Rahman  
3. Mid engineer — Arjun Patel  
4. Senior PM — Mei-Lin Tan  
5. Designer — Yuki Nakamura  

Additional audit accounts: `qa.audit.*@example.com`, `qa.perf@example.com`, `qa.acc.*@example.com`.

## Batches

1. Auth / profile  
2. Resume / AI parse accuracy  
3. Dashboard / me / entitlements  
4. Discover / swipe / saved  
5. Matching  
6. Quick / full apply + preview  
7. Application tracker transitions  
8. Career assistant  
9. Notifications / subscriptions  
10. Responsive / cross-browser (web only where possible)  
11. Security (non-destructive)  
12. Performance timings  
13. E2E persona smoke  

## Pass criteria

- **PASS:** Observed response matches expected behavior with evidence  
- **FAIL:** Implemented but incorrect  
- **BLOCKED:** Environment prevents verification  
- **NOT IMPLEMENTED:** No code/API path  
- **NOT TESTED:** In scope but not executed this run  

## Isolation rules

No real PII, no real employer apply, no real payments, no destructive DB wipes, no secret printing.
