# ATS provider capability matrix (Phase 21)

**Honesty rule:** `submission=true` only when a controlled proof exists. Public board ingest ≠ permission to submit.

| Provider | Discovery (HireAsian) | Schema | Submission | Confirmation | Auth | Rate limits | Automation restrictions |
| --- | --- | --- | --- | --- | --- | --- | --- |
| HireAsian employer jobs | Yes | Yes | **Yes** (in-platform adapter, tested) | Yes (ATS row id evidence) | Candidate session | Soft worker limits | Employer-owned jobs only |
| Greenhouse | Yes (public board API) | Yes (job questions / fixtures) | **Blocked** without per-board Job Board API key | Partial | HTTP Basic board key | Provider 429 | No universal key; no CAPTCHA bypass |
| Lever | Yes (public postings) | Yes (fixtures + questions API) | **Blocked** without account API key | Partial | Lever admin API key | **429 sensitive** | No mass live tests |
| Ashby | Yes (public board) | Documented (`applicationForm`) | Stub / not activated | Stub | Org API | Unknown | Not for arbitrary indexed boards |
| SmartRecruiters | Yes (company postings) | Documented (configuration API) | Stub / not activated | Status API documented | SmartToken / OAuth | Unknown | Partner auth required |
| Browser permitted | Partial (`apply_url`) | Partial | Stop on walls | Receipt only if captured | N/A | N/A | **Not universal**; never solve CAPTCHA |
| Assisted fallback | Yes | N/A | Human WebView | Confirm / email webhook | N/A | N/A | Default when auto unsupported |

## Controlled proof

- **Proven:** `hireasian_inplatform` — swipe → queue → prepare → ATS create → `applied` with `provider_reference` (pytest E2E).
- **Not proven live:** Greenhouse / Lever HTTP submit (fixtures + `auth_missing` path only).
