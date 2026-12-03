# HireAsian — Gap Register

**Audit date:** 2026-12-02  
**Severity:** P0 security/integrity/false claims · P1 core journey · P2 competitive · P3 polish

| ID | Area | Finding | Evidence | Severity | User Impact | Recommendation | Dependencies |
| --- | --- | --- | --- | --- | --- | --- | --- |
| G001 | Marketplace | Near-zero employer-owned supply (1 active employer job; 1 verified org) | Live SQL ownership + orgs | **P0** | Two-sided pilot story fails | Staff verification; onboard real corridor employers | Ops capacity |
| G002 | Job intel | Corridor thin (PK 3, AE 6, SA 0, QA 0, PH 0) | Live SQL country/location heuristics | **P1** | PK→GCC promise unmet | Verify Careem+regional boards; enrich geo | Board discovery |
| G003 | Job intel | ~90% active jobs missing salary | SQL missing_salary=1451/1619 | **P2** | Weak filters/match salary dim | Parse compensation fields; UI honesty when unknown | Adapter payloads |
| G004 | Apply | Autonomous consent/queue/campaigns have no mobile UX | Mobile grep; API `autonomous_apply.py` | **P1** | Feature undiscoverable | Ship opt-in + queue screens from design tokens | Phase 21 API |
| G005 | Apply | Partner ATS submit blocked (no per-board keys) | Adapters capability submission=false; env | **P2** | Cannot auto-apply Greenhouse/Lever at scale | Credential vault + employer partnerships; keep assisted fallback | Legal/contracts |
| G006 | Apply | Browser automation not implemented (stub) | `adapters/browser.py` supports=False | **P2** | No form-fill path | Only if policy-permitted sites; CAPTCHA-stop remains | Playwright worker |
| G007 | Apply | Email confirmation webhook weak ownership/idempotency | `webhooks.py`; EMAIL docs | **P1** | Risk of forged/confused Applied | Bind secret+owner+idempotency before ESP | Resend inbound |
| G008 | AI | Live AI deferred (empty GROQ key) | `.env.docker`; EXTERNAL_DEPENDENCIES | **P2** | Thin “AI-native” feel | Enable after UX surfaces + budgets | Founder auth |
| G009 | Payments | No RevenueCat/Stripe | entitlements QA; pricing copy | **P1** | Cannot monetize honestly | Store SDK; remove QA toggle from prod builds | App store accounts |
| G010 | Comms | Push not implemented | No Expo push pipeline | **P2** | Miss re-engagement | After auth+notification prefs stable | APNs/FCM |
| G011 | Comms | Resend domain/inbox limits | EXTERNAL_DEPENDENCIES; email service | **P1** | Invites/reset unreliable | Verify domain; rotate test keys | DNS |
| G012 | Quality | No CI workflows | No `.github/` | **P1** | Regressions ship silently | GitHub Actions: pytest + mobile typecheck + web build | Repo hosting |
| G013 | Quality | Zero `apps/web` automated tests | Glob `*.test.*` empty | **P2** | Employer portal fragile | Playwright smoke for login/jobs/ATS | CI |
| G014 | Mobile | Settings AI tailor / salary toggles local-only; export dead-end | `settings.tsx` | **P2** | Fake controls erode trust | Persist or remove; finish export share sheet | API prefs |
| G015 | Matching | Production match quality unmeasured; synthetic p@10=0.5 | `run_evaluation` this audit; MARKETPLACE_MATCH_EVALUATION.md | **P2** | Overclaim risk | Log shadow metrics; expand labels to 300; never market as hire probability | Analytics |
| G016 | Docs | README/QA inventory contradict shipped employer+multi-ATS | README vs `apps/web/employer`, adapters | **P3** | Misleads operators/investors | Refresh canonical docs from as-built | — |
| G017 | Native | SecureStore device UAT blocked | Phase 18 reports | **P2** | Session persistence unknown on device | Install Xcode/Android Studio; run Phase 18 | Toolchain |
| G018 | Security | In-process rate limits not shared across workers | `modules/rate_limit.py` | **P2** | Bypass under multi-replica | Redis/token bucket when scaling | Redis |
| G019 | Resume | Layout-aware parse/rebuild limited | resume_parse comments; heuristic intel | **P2** | Weaker than Rezi rewrite | Improve parser; keep no-fabrication rule | Optional Docling |
| G020 | Campaigns | Campaign rows stored; selection/enqueue loop minimal | Phase 21 campaigns API | **P3** | Batch apply incomplete | Finish after single-swipe UX | G004 |
| G021 | Ashby/SR | Adapters in ingestion code unused in live boards | SQL boards providers; adapter files | **P3** | Dead code surface | Register boards only after probe | Discovery |
| G022 | Monitoring | No production APM/alerting wired | EXTERNAL_DEPENDENCIES | **P1** for prod | Blind incidents | Add after staging traffic | Ops choice |
| G023 | Temporal | Optional worker build context inconsistency risk | docker-compose temporal-worker context | **P3** | Breaks when enabling Temporal | Align Dockerfile contexts | — |
| G024 | Identity | Swipe device_id vs candidate auth_sub coupling fragile for autonomy | swipes.py enqueue condition | **P1** | Missed/wrong enqueue | Require Bearer for autonomous enqueue | Auth |

---

## Priority order (execution)

1. G001 + G002 — supply truth for corridor  
2. G004 + G024 — make autonomous real for users (in-platform first)  
3. G012 + G011 + G009 — CI, email, payments honesty  
4. G007 — Applied integrity  
5. G008 / G005 — AI and partner submit only with controls  
