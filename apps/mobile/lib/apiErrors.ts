import { isLikelyOfflineError } from "./network";

/** Calm, human copy for auth / AI rate limits — never dump raw HTTP text. */
export const RATE_LIMIT_USER_MESSAGE =
  "Too many attempts. Wait a moment and try again";

type ErrorLike = {
  status?: number;
  message?: string;
  requestId?: string;
};

export const OFFLINE_USER_MESSAGE = "You're offline. Check your connection and try again.";

/**
 * Only 4xx detail written for people reaches the screen. 5xx ("Internal error"), bare
 * "HTTP 500" and fetch TypeErrors ("Failed to fetch") get the caller's own copy.
 */
export function userFacingApiError(
  err: unknown,
  fallback = "Something went wrong. Try again.",
): string {
  if (err && typeof err === "object" && "status" in err) {
    const e = err as ErrorLike;
    if (e.status === 429) return RATE_LIMIT_USER_MESSAGE;
    const msg = (e.message || "").trim();
    if (e.status !== undefined && e.status >= 400 && e.status < 500 && msg && !/^HTTP \d+/i.test(msg)) return msg;
    // Server faults carry a short reference support can find in the API log.
    if (e.status !== undefined && e.status >= 500 && e.requestId) return `${fallback} (ref ${e.requestId.slice(0, 8)})`;
    return fallback;
  }
  if (isLikelyOfflineError(err)) return OFFLINE_USER_MESSAGE;
  return fallback;
}

export function isRateLimited(err: unknown): boolean {
  return Boolean(
    err && typeof err === "object" && "status" in err && (err as ErrorLike).status === 429,
  );
}
