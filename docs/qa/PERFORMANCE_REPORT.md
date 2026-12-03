# Performance Report

**Method:** Wall-clock `perf_counter` around urllib calls to live API (`docs/qa/evidence/performance_timings.json`).  
**Not** a load test; single-client latency only.

## Measured

| Operation | Latency | Notes |
| --- | --- | --- |
| `GET /health` | ~30 ms | PASS |
| Register/login | ~450 ms | bcrypt dominate |
| `GET /jobs` (authed) | ~76 ms | n=3, Typesense |
| Resume upload+parse (md personas) | 17–29 ms | Text path; not PDF OCR |

## Not measured (instrumentation unavailable / out of scope)

- Lighthouse / CWV for Next  
- Mobile JS bundle / TTI  
- Concurrent users  
- Large binary PDF OCR  
- AI provider RTT (deterministic offline tailor)  
- Memory growth / leak profiles  

## Reliability observations

- API remained responsive throughout audit  
- Apply after resume ready succeeded  
- Pytest flake when Typesense env differs from SQLite unit world — reliability of **CI**, not prod latency  

## Verdict (perf slice)

Core API paths are fast enough for local MVP smoke. No production SLO claims.
