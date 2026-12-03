# External dependencies register

**Updated:** 2026-12-02 (Phase 21)  
**Honesty:** Missing credentials / toolchains block live delivery/payments/AI/native SecureStore verification / partner ATS submit — not evidence of fake success.

| Dependency | Missing | Who provides | Blocks | Exact next action |
| --- | --- | --- | --- | --- |
| Groq / Qwen (`GROQ_API_KEY`) | Key empty | Founder / ops | Live AI only | **DEFERRED BY FOUNDER** — leave empty; offline assistants remain |
| Resend (`RESEND_API_KEY` + domain) | Local test key in gitignored `.env.docker`; domains list empty; FROM=`beth.t@example.com` until `hireasian.app` verified | Ops | Branded transactional email (invites, reset, verify, application) | Rotate chat-pasted keys; verify domain for production FROM; send only to Resend-allowed inbox while unverified |
| Full Xcode + iOS Simulator | Not installed (CLT only) | Operator Mac | Native SecureStore / Keychain device UAT | Install Xcode.app; `xcode-select -s` to it; boot iPhone sim; `expo start --ios` |
| Android Studio + SDK + `adb` | Not installed | Operator Mac | Native SecureStore / EncryptedSharedPreferences UAT | Install Android Studio + SDK; create AVD; `expo start --android` |
| RevenueCat / App Store / Play | Not integrated | Founder + mobile ops | Real candidate subscriptions | Implement store SDK; remove QA plan toggle from production builds |
| Stripe / card billing | Not present | Founder + ops | Employer/paid web billing | Merchant onboarding + webhook secrets when chosen |
| Org verification operator | Human + `HIREASIAN_OPS_TOKEN` | Ops | Published employer jobs | Staff verification queue; use ops verify endpoint |
| PostHog (optional) | Key empty | Ops | Product analytics sink | Optional; `capture()` remains local-safe |
| Production domain / TLS / hosting | Not production | Ops | Production | Provision when staging criteria met |
| Monitoring / alerting | Not wired | Ops | Production ops visibility | Choose provider after staging traffic |
| Support / incident ownership | Unassigned | Founder | Production support | Name on-call before public launch |
| Expo Push | Not wired | Engineering + Apple/Google | Candidate push | Wire tokens after store prep |
| Calendar invite email | Depends on Resend | Ops | Interview invite delivery | Optional after Resend; in-app schedule works without it |
| Greenhouse Job Board API key (per board) | Not stored | Employer / ops | Live Greenhouse autonomous submit | Issue board key in Greenhouse Dev Center; store server-side per `company_board_id` |
| Lever API key | Not stored | Employer Super Admin | Live Lever autonomous submit | Issue key with apply permissions; handle 429 |
| Ashby / SmartRecruiters API credentials | Not stored | Employer | Activate those adapters | Partner onboarding |

### Phase 21 note

Autonomous apply is consent-gated. **HireAsian in-platform** adapter is proven in controlled tests. Greenhouse/Lever/browser remain capability-honest without universal submit. Assisted mode stays default.

### Phase 15–19 note

In-app notifications, JWT refresh, org export/deletion-request, ATS interviews (incl. `ends_at` + org calendar API), ops deletion review (approve/reject without hard delete), and employer/ops web surfaces are in place. Mobile refresh tokens use SecureStore (native) / sessionStorage (web) in code; **native SecureStore device verification remains BLOCKED** until Xcode or Android Studio is installed (Phase 18). Phase 20 deployed refresh concurrency locking (`.with_for_update()` + reuse grace) to the API image; live Compose Postgres verification **10/10** DB trials passed. Outbound email/push and live AI remain blocked/deferred as above. Native SecureStore verification remains blocked on Xcode/Android Studio.

### Block scope key

- **Development:** rarely blocked — mocks/offline paths exist  
- **Staging:** email/AI/payments blocked without keys  
- **Production:** all of the above plus domain, monitoring, support
