/**
 * Decode JWT payload without verifying the signature.
 * Used only for client-side routing decisions (e.g. reject employer tokens).
 * Server remains the source of truth for authorization.
 */
function base64UrlToUtf8(segment: string): string {
  const normalized = segment.replace(/-/g, "+").replace(/_/g, "/");
  const pad =
    normalized.length % 4 === 0 ? "" : "=".repeat(4 - (normalized.length % 4));
  const b64 = normalized + pad;
  if (typeof atob === "function") {
    return atob(b64);
  }
  // Node / Vitest
  return Buffer.from(b64, "base64").toString("utf8");
}

export function decodeJwtPayload(token: string): Record<string, unknown> | null {
  try {
    const parts = token.split(".");
    if (parts.length < 2) return null;
    const parsed = JSON.parse(base64UrlToUtf8(parts[1])) as unknown;
    if (!parsed || typeof parsed !== "object") return null;
    return parsed as Record<string, unknown>;
  } catch {
    return null;
  }
}

export function isEmployerAccessToken(token: string | null | undefined): boolean {
  if (!token) return false;
  const payload = decodeJwtPayload(token);
  return payload?.typ === "employer";
}

export function isCandidateAccessToken(token: string | null | undefined): boolean {
  if (!token) return false;
  const payload = decodeJwtPayload(token);
  return payload?.typ === "candidate";
}
