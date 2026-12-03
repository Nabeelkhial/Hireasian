# HireAsian — Test Evidence (Read-Only Audit)

**Audit date:** 2026-12-02  
**CI:** None in repository (no `.github/workflows`). All runs are local/manual.

## Inventory

| Suite | Location | Approx count | Notes |
| --- | --- | --- | --- |
| API pytest | `services/api/tests/test_*.py` | **32** files | Primary evidence |
| Ingestion pytest | `services/ingestion/tests/` | **6** | Normalize/upsert/geo |
| Mobile vitest | `apps/mobile/lib/**/*.test.ts` | **4** | Unit only (auth-refresh, deck, onboarding) |
| Packages vitest | `packages/*/…` | **2** | tokens/contracts |
| Web | `apps/web` | **0** | No frontend tests found |
| Native E2E / Playwright product suite | — | **0** | Playwright not first-party apply worker; no app E2E |

## Actually executed during this audit (non-destructive)

| Command / action | Result | Notes |
| --- | --- | --- |
| Offline `run_evaluation(100, 10)` | Completed | `precision_at_k=0.5`, `recall_at_k≈0.4545`, `negatives_in_topk=0`, `constraint_pass_rate=1.0` |
| Read-only SQL against Compose Postgres | Completed | Job/corridor/org counts (see architecture + current-state docs) |
| Full pytest re-run of entire tree | **Not run** in this audit pass | Avoids claiming green without execution |

## Recent phase evidence already on disk (prior sessions; treat as historical)

| Report | Claimed | Treat as |
| --- | --- | --- |
| `docs/operations/PHASE_20_*` | Refresh concurrency 10/10 DB trials | Historical ops evidence — not re-run here |
| `docs/operations/PHASE_21_*` | `test_phase21_autonomous_apply.py` 11 passed | Historical; file still present |
| `docs/operations/PHASE_17_UAT_REPORT.md` | Browser UAT PASS | Historical; environment-dependent |
| `docs/operations/PHASE_18_*` | Native SecureStore **BLOCKED** | Still accurate vs toolchain |

## Coverage by critical journey

| Journey | Automated evidence | Gap |
| --- | --- | --- |
| Candidate register/login/refresh | `test_auth_*.py`, `test_refresh_concurrency.py` | No mobile E2E |
| Resume upload/parse/ready | `test_resume_*.py` | PDF/DOCX depth limited vs layout-aware OCR |
| Discover/swipe/saved | `test_swipes.py`, `test_saved.py`, mobile `deck.test.ts` | No device swipe UAT in CI |
| Assisted apply | `test_applications.py` | No WebView E2E |
| Autonomous apply (in-platform) | `test_phase21_autonomous_apply.py` | No mobile consent UI tests |
| Matching | `test_matching_engine.py`, `test_phase10_marketplace.py` | Synthetic only |
| Employer ATS | `test_employer_platform.py`, `test_phase9_employer.py` | No web UI tests |
| Notifications API | `test_notifications.py` | Push not covered |
| Ingestion | ingestion tests + ops reports | Ashby/SR adapters unexercised in live boards |
| Security IDOR suite | partial in employer/auth tests | No dedicated red-team suite |

## Flaky / environmental risks

- In-memory SQLite TestClient suites depend on `StaticPool` + model registration in `conftest.py`.
- Compose vs host Postgres port shadowing previously affected live verification (Phase 20 notes).
- Rate limit disabled in tests via `HIREASIAN_DISABLE_RATE_LIMIT`.
- AI suites mock provider; live Groq blocked without key.

## Distinction rule used in this audit

- **VERIFIED_WORKING** requires either tests executed in this pass, or live read-only observation of running Compose data/APIs without mutation claims beyond SELECT.
- Presence of a test file alone → at most **IMPLEMENTED_NOT_VERIFIED** unless prior phase report is cited as historical.
