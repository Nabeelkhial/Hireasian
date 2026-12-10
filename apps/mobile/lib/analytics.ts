/** Client analytics stub — never send PII (names, emails, resume, RTW, amounts). */

// Same rule as the API's analytics.scrub: whole keys, key parts split on "_"/"-", and email-looking values.
const BLOCKED_KEYS = new Set(["first", "last", "amount", "work_auth", "rtw"]);
const BLOCKED_PARTS = new Set(["email", "phone", "password", "token", "secret", "name", "resume", "address", "salary"]);
const EMAIL = /[^@\s]+@[^@\s]+\.[^@\s]+/;

export function scrub(properties?: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(properties || {})) {
    const key = k.toLowerCase();
    if (BLOCKED_KEYS.has(key) || key.split(/[_-]/).some((p) => BLOCKED_PARTS.has(p))) continue;
    if (typeof v === "string" && EMAIL.test(v)) continue;
    out[k] = v;
  }
  return out;
}

export function capture(event: string, properties?: Record<string, unknown>) {
  const props = scrub(properties);
  if (__DEV__) {
    // eslint-disable-next-line no-console
    console.log(`[analytics] ${event}`, props);
  }
}
