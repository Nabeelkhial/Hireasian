/** Client analytics stub — never send PII (names, emails, resume, RTW, amounts). */

const BLOCKED = new Set([
  "email",
  "name",
  "first",
  "last",
  "resume",
  "password",
  "amount",
  "work_auth",
]);

export function capture(event: string, properties?: Record<string, unknown>) {
  const props: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(properties || {})) {
    if (!BLOCKED.has(k.toLowerCase())) props[k] = v;
  }
  if (__DEV__) {
    // eslint-disable-next-line no-console
    console.log(`[analytics] ${event}`, props);
  }
}
