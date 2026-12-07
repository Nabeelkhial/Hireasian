# Billing and push activation runbook

**Scope:** Candidate mobile (`apps/mobile`) + API entitlements/notifications.  
**Honesty rule:** Release builds must not activate QA entitlements or claim live store push until integrations below are verified.

---

## Billing (App Store / Play)

| Integration | Status | Placeholder / owner |
| --- | --- | --- |
| RevenueCat project | Not connected | `REVENUECAT_API_KEY` (iOS/Android), dashboard product IDs |
| Apple StoreKit 2 | Not connected | `EXPO_PUBLIC_STORE_BILLING=1` only after TestFlight IAP works |
| Google Play Billing | Not connected | Play Console subscription SKUs + service account |
| Webhook | Stub live | `POST /api/v1/webhooks/billing/store` — requires allow flag + signature |
| Mobile honesty | Shipped | `lib/billing/honesty.ts` — `allowQaEntitlements()` false when `!__DEV__` |

### Environment (mobile)

| Variable | Purpose |
| --- | --- |
| `EXPO_PUBLIC_STORE_BILLING` | `1` / `true` when store purchase UI may appear |
| `EXPO_PUBLIC_ALLOW_QA_ENTITLEMENTS` | Lab only; **ignored in release** (`!__DEV__`) |

### Activation checklist

1. Create subscription products (Quarterly, Yearly, Diamond) in App Store Connect and Play Console — use localized prices only (never ship `US$9.99` in UI).
2. Wire RevenueCat (or native IAP) and map offerings → `purchasesAvailable()` / paywall CTAs.
3. Enable store webhook in API with signing secret rotation per `docs/operations/SECRET_ROTATION.md`.
4. Test: sandbox purchase → `GET /entitlements` shows `billing_source: store` (not `qa`).
5. Test: production build with QA env set → paywall shows “Continue browsing”, no lab Activate.

---

## Push (APNs / FCM)

| Integration | Status | Placeholder / owner |
| --- | --- | --- |
| `expo-notifications` | Not installed | Add when push pipeline is ready |
| Apple APNs key | Not configured | `.p8` key ID, Team ID, bundle ID |
| Firebase FCM | Not configured | `google-services.json` / `GoogleService-Info.plist` |
| API delivery worker | Deferred | Queue + device token table |
| Mobile honesty | Shipped | `remotePushAvailable()` → `false`; prefs copy says “rolling out” |

### Activation checklist

1. Install and configure `expo-notifications` with production credentials.
2. Implement `remotePushAvailable()` to reflect real capability (tokens + permission).
3. Update `permissionHonesty` tests when push goes live — must not claim OS permission without request.
4. Staging: send test push; confirm inbox still works if push fails (in-app alerts).
5. Production: verify preference toggle does not imply “push is on” until delivery succeeds.

---

## Quick verification

```bash
cd apps/mobile && pnpm test          # honesty vitest
cd services/api && uv run pytest tests/test_milestone_billing.py -q
```

Native smoke: `docs/operations/NATIVE_SMOKE_RUNBOOK.md`.