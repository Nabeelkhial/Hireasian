# HireAsian — Current-State Audit

**Mode:** READ-ONLY / NO IMPLEMENTATION  
**Benchmark lens:** Rezi-level AI-native job search & application product quality  
**Date:** 2026-12-02  
**Evidence sources:** Source tree, Alembic history, Compose Postgres SELECTs, offline match evaluation, prior phase reports (cited as historical).

---

## 1. Executive snapshot

HireAsian is a **real engineering system**: multi-ATS ingestion, candidate mobile loop, employer web portal, honest assisted apply, match-1.0 with explanations, and a **consent-gated autonomous apply backend** proven only for HireAsian-owned jobs.

It is **not** yet a Rezi-comparable polished consumer product: corridor job supply is thin, salary data is sparse, live AI is deferred, autonomous apply lacks candidate UI and partner ATS credentials, payments/push are absent, and there is **no CI**.

Compose reality today: **~1619 active sourced jobs**, **1 verified org**, **1 active employer job**, **1 candidate** in DB — staging laboratory, not two-sided marketplace traction.

---

## 2. Feature evidence matrix

Status legend: `VERIFIED_WORKING` | `IMPLEMENTED_NOT_VERIFIED` | `PARTIALLY_IMPLEMENTED` | `MOCKED_OR_PLACEHOLDER` | `NOT_IMPLEMENTED` | `BLOCKED_EXTERNAL_DEPENDENCY` | `BROKEN` | `UNKNOWN`

| Capability | UI | API | Database | Integration | Test | Status | Evidence |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Candidate register/login | Mobile welcome/onboarding | `auth.py` | `candidates` | Local JWT | `test_auth_*` | **IMPLEMENTED_NOT_VERIFIED** | Code+tests exist; full suite not re-run this pass |
| Refresh rotation / theft revoke | Mobile auth-refresh | `auth` + `refresh.py` | `refresh_sessions` | — | `test_refresh_concurrency.py`, Phase 20 report | **IMPLEMENTED_NOT_VERIFIED** (historically verified) | Phase 20 ops report |
| Onboarding steps | `onboarding/[step].tsx` | profile via auth/me | `profile` JSON | — | mobile validation tests | **PARTIALLY_IMPLEMENTED** | Consents mostly client-side |
| Resume upload PDF/DOCX/MD | Resume screens | `resumes.py` | files + facts | `pypdf`/`python-docx` | `test_resume_*` | **IMPLEMENTED_NOT_VERIFIED** | `resume_parse.py`, ALLOWED_EXT |
| Resume ready gate | Builder/review | resumes + apply gates | `resume_status` | — | `test_resume_mandatory.py` | **IMPLEMENTED_NOT_VERIFIED** | |
| Discover swipe deck | `discover.tsx` | jobs + swipes | `swipes`/`jobs` | Typesense optional | `test_swipes`, deck.test | **IMPLEMENTED_NOT_VERIFIED** | Swipe ≠ apply |
| Job detail + report | `job/[id].tsx` | jobs/report | `job_reports` | — | jobs tests | **IMPLEMENTED_NOT_VERIFIED** | |
| Match explanations | Job/intel UI paths | `intelligence` + matching | — | Deterministic match-1.0 | matching tests + offline eval **this pass** | **PARTIALLY_IMPLEMENTED** | Offline p@10=0.5; not production-measured |
| Saved jobs | `saved.tsx` | `/saved` | swipe decisions | — | `test_saved.py` | **IMPLEMENTED_NOT_VERIFIED** | |
| Assisted apply WebView | apply/* | `applications.py` | `applications` | External `apply_url` | `test_applications.py` | **IMPLEMENTED_NOT_VERIFIED** | Human submit; not auto |
| Application tracker honesty | `applications.tsx` + tracker.ts | PATCH status | statuses + confirmed | Email webhook stub | finish_gaps webhook test | **PARTIALLY_IMPLEMENTED** | Applied needs confirm; ESP not live |
| Autonomous consent API | **No mobile opt-in UI** | `/autonomous-apply/*` | `autonomous_apply_consents` | — | `test_phase21_*` (historical 11p) | **PARTIALLY_IMPLEMENTED** | API yes; UX gap |
| Autonomous swipe enqueue | Tracker labels only | swipes → orchestrator | applications queued | Worker drain | Phase 21 tests | **PARTIALLY_IMPLEMENTED** | In-platform only |
| Partner ATS auto-submit | — | greenhouse/lever adapters | attempts | Needs per-employer keys | fixtures + auth_missing | **BLOCKED_EXTERNAL_DEPENDENCY** | |
| Browser automation apply | Assisted WebView only | browser adapter stub | — | No Playwright worker | — | **NOT_IMPLEMENTED** (stub) | CAPTCHA stop by design |
| Career assistant | `career.tsx` | `/assistant/chat` | AI usage | Groq key empty | `test_phase13/14` | **BLOCKED_EXTERNAL_DEPENDENCY** / offline path | Key deferred |
| Notifications inbox | `notifications.tsx` | `/notifications` | notifications tables | No push | `test_notifications.py` | **PARTIALLY_IMPLEMENTED** | In-app only |
| Paywall / subscriptions | `paywall.tsx` | entitlements QA | plan fields | RevenueCat **absent** | entitlements tests | **MOCKED_OR_PLACEHOLDER** | QA plan toggle |
| Employer portal | `apps/web/employer/*` | `/employer/*` | orgs/ATS | — | employer tests | **IMPLEMENTED_NOT_VERIFIED** | |
| Org verification | Ops + employer | ops verify | `verification_status` | Human ops | phase9 tests | **PARTIALLY_IMPLEMENTED** | 1 verified org live |
| Employer ATS pipeline | web ATS pages | ATS endpoints | `ats_*` | — | employer tests | **IMPLEMENTED_NOT_VERIFIED** | |
| Interviews | web + API | interviews | `ats_interviews` | — | phase15/16 tests | **IMPLEMENTED_NOT_VERIFIED** | |
| Job ingestion multi-ATS | Ops/ingestion | boards/sync | jobs/boards/runs | GH/Lever/RemoteOK live; Ashby/SR code unused | ingestion tests | **PARTIALLY_IMPLEMENTED** | Live sources 3 providers |
| Email delivery | — | Resend module | — | Resend key/domain | EMAIL docs | **BLOCKED_EXTERNAL_DEPENDENCY** | Domain/inbox limits |
| Push notifications | permission screen | — | — | Expo Push | — | **NOT_IMPLEMENTED** | |
| Agent marketplace UI | design later only | marketplace API partial | — | — | — | **NOT_IMPLEMENTED** (product UI) | |
| CI/CD | — | — | — | — | — | **NOT_IMPLEMENTED** | |

---

## 3. Candidate product journey

### Working path (code-complete, not fully UAT’d this pass)

Register/login → onboarding → resume ready → discover/swipe → job detail → prepare application → preview → assisted WebView → confirm Applied → tracker.

### Dead ends / friction

| Issue | Evidence |
| --- | --- |
| Autonomous mode has **no settings/consent screens** on mobile | Grep `autonomous` in mobile → tracker labels only |
| AI tailor toggle in settings is **local React state** | `settings.tsx` `useState(true)` — not API-backed |
| Data export fetches JSON then Alert “later build” | `settings.tsx` exportData |
| Paywall not store-backed | RevenueCat absent; entitlements QA |
| Notifications permission screen without push pipeline | `notifications-permission.tsx` |
| Match score must never mean hire chance — OK in engine comments; UI must stay honest | design rules + `matching/engine.py` |
| Device id hard-coded `mobile-dev-1` pattern historically | `lib/api.ts` risk for multi-device |

### Journey completeness verdict

**Assisted candidate journey is navigable in product code** with loading/empty/error patterns on key screens. **Autonomous / Rezi-like “one swipe and it’s submitted” is not a complete candidate experience** — backend only for eligible HireAsian jobs after API consent.

---

## 4. Job intelligence (live Compose SELECTs)

| Metric | Value |
| --- | --- |
| Total / active / inactive | 1622 / 1619 / 3 |
| Active sourced / employer-owned | 1618 / 1 |
| Missing description (active) | 4 |
| Missing company (active) | 0 |
| Missing location (active) | 3 |
| Missing salary min+max (active) | **1451** (~90%) |
| Fresh &lt;48h (active) | 1619 |
| Duplicate `content_hash` groups | **0** |
| Sources | greenhouse 1413, lever 104, remoteok 101, hireasian 4 |
| Boards registered | GH×3, Lever×1, RemoteOK×1 — **Ashby/SR adapters present in code, zero boards** |
| Last sync finished | 2026-12-02 02:58:58Z |

### Country enrichment (`country_code` on active jobs)

US 769, null 323, GB 134, IE 89, CA 79, SG 62, IN 52, … AE 6, PK 3, MY 2.

### Pakistan→GCC corridor (active, heuristic)

| Market | Approx active jobs |
| --- | --- |
| Pakistan | **3** |
| UAE | **6** |
| Saudi | **0** |
| Qatar | **0** |
| Singapore | **62** |
| Malaysia | **2** |
| India | **52** |
| Philippines | **0** |

**Verdict:** Large global/US-heavy inventory from a few Western ATS boards; **not meaningful two-sided corridor supply**. Employer-owned publishable supply ≈ **1** active job.

---

## 5. Matching & recommendations

- Algorithm: **`match-1.0`** (`modules/matching/engine.py`) — skills, experience, seniority, location, employment, salary, freshness; protected attrs scrubbed.
- Recommend: `recommend.py` excludes swiped/applied.
- Offline eval **executed this audit:** precision@10 = **0.50**, recall@10 ≈ **0.45**, negatives_in_topk = **0**, constraint_pass_rate = **1.0**, n≈100 synthetic pairs (`run_evaluation`).
- Production precision/recall: **NOT MEASURED**.
- Online learning from swipes: **NOT IMPLEMENTED**.
- Resume quality / job fit / application readiness are **not** three separate productized scores (resume_intel heuristics exist separately).

---

## 6. Resume intelligence

| Ability | Status | Evidence |
| --- | --- | --- |
| Parse PDF/DOCX/MD/TXT | Implemented | `resume_parse.py`, deps in `pyproject.toml` |
| Structured facts + confirmed flag | Implemented | `ResumeFact`, facts API |
| Preserve vs invent | Guarded | Tailor/confirmed facts; work_auth never inferred |
| Resume quality / ATS notes | Heuristic | `resume_intel.py` `provenance: deterministic_parser` |
| JD keyword gaps | Partial via match skills_missing | matching engine |
| Tailor package | Implemented (AI optional) | `tailor_application` workflow |
| Export PDF | Implemented | `render_pdf_bytes` |
| Layout-faithful DOCX/PDF rebuild | Limited | Comment: Docling longer-term |

---

## 7. Application engine (strategic)

### Swipe semantics

| Action | Effect |
| --- | --- |
| Left / `pass` | Record pass; no application |
| Right / `interested` or `priority` | Save interest; **if** `application_mode=autonomous` + active consent → may enqueue |
| Undo | Deletes swipe; cancels cancelable autonomous rows for job |

### Assisted path

prepare → `awaiting_approval` → approve → WebView `apply_url` → `submitted_unconfirmed` → user confirm or email webhook → `applied` (`confirmed=true` required).

### Autonomous path (Phase 21)

Consent API → mode autonomous → policy → queue → prepare snapshot → adapter.  
**Proven adapter:** `hireasian_inplatform`.  
**Not live:** Greenhouse/Lever HTTP without employer keys; browser stub never auto-selected.  
**Mobile:** no consent/campaign/queue UX beyond status labels.

### Honest distinctions (enforced in product rules + code)

Interested ≠ Applied; package ≠ submitted; WebView open ≠ Applied; unconfirmed ≠ verified Applied.

---

## 8. AI architecture

| Layer | Reality |
| --- | --- |
| Gateway | `ai_gateway/gateway.py` task budgets + meter |
| Provider | OpenAI-compatible (`llm/provider.py`); Groq/Qwen defaults; **keys empty in `.env.docker`** |
| Tools | `ai_tools` registry + loop |
| Assistants | Career + employer; refuse auto-apply claims |
| Fallback | Deterministic parsers / offline handlers when blocked |
| Usage | `ai_usage` + ops endpoints |
| This audit | **No provider calls made** |

Features using live LLM: blocked without key. Tailor/match/resume_intel have strong deterministic paths.

---

## 9. Employer experience

Substantial Next.js portal: register, onboarding, dashboard, jobs, pipeline, ATS detail, talent, team, invites, interviews, assistant, billing, settings + ops console.

Gaps: real billing; verification staffing (1 verified org); candidate discovery liquidity; email invites depend on Resend; agent credentials dormant; web untested automatically.

Tenant isolation: org-scoped queries in employer API + tests — **IMPLEMENTED_NOT_VERIFIED** at full adversarial depth.

---

## 10. UX / design quality

Strengths: design tokens (`packages/tokens`, `design/tokens`), Space Grotesk/Inter rules, edge-case screens in design inventory, tracker honesty copy.

Below Rezi polish: marketing web still generic in places; employer UI functional not “consumer-delight”; mobile settings half-wired; autonomous feature invisible; export dead-end; paywall non-store; inconsistent doc/product promises.

---

## 11. Security & reliability (safe observation)

Strengths: refresh locking (Phase 20), Applied confirmation gate, no simulated email success, rate limits (in-process), ops token gate, resume share flags, scrubbed analytics props.

Gaps: email confirm webhook ownership/idempotency weak; no CI; Redis not used for durable queues; Temporal profile build risk; partner credential vault not built; native SecureStore device UAT blocked (Phase 18).

---

## 12. Scores (engineering, /10)

| Dimension | Score |
| --- | --- |
| Candidate UX | **6.0** |
| Job discovery | **7.0** |
| Job intelligence | **5.0** |
| Matching | **5.5** |
| Resume intelligence | **6.0** |
| Autonomous application capability | **4.0** |
| Application tracking | **7.0** |
| AI experience | **3.5** |
| Employer experience | **6.0** |
| Security | **6.5** |
| Reliability | **5.5** |
| **Overall product maturity** | **5.5** |

---

## 13. Final assessment answers

1. **Genuinely working:** Ingestion→canonical jobs→discover/swipe; assisted apply honesty; employer ATS core; match-1.0 explanations; refresh sessions; in-platform autonomous adapter (API/tests).
2. **Partially working:** Notifications, email, AI (offline), autonomous apply (no mobile UX / no partner ATS), corridor enrichment, paywall.
3. **Missing:** CI, RevenueCat/Stripe, push, Rezi-like one-click partner apply, rich resume rewrite UX, production monitoring, marketplace liquidity.
4. **Below Rezi:** End-to-end “apply for me” polish, resume product depth, AI coaching presence, payment-grade subscriptions, design finish, trust/ops of live auto-submit at scale.
5. **Build next:** Mobile autonomous consent+queue UX; corridor board expansion; salary/location enrichment; wire Resend properly; CI.
6. **Stop building:** Fake universal auto-apply claims; agent marketplace UI; more ATS adapters without credentials; optimizing synthetic match scores as marketing KPIs.
7. **Five highest-impact improvements:** (1) Candidate autonomous consent/queue UX for HireAsian jobs, (2) Verified employer supply in corridor, (3) Job metadata quality (salary/geo), (4) CI + regression gate, (5) Live AI only with budgeted gateway after product surfaces ready.
8. **Shortest credible Rezi-level candidate route:** Perfect assisted+honest tracker → ship mobile autonomous for **in-platform** jobs only → deepen resume tailor/export UX → add **one** credentialed partner adapter in sandbox → then AI coaching. Do **not** promise Greenhouse-wide auto-apply.
