/** Calm, human copy for auth / AI rate limits — never dump raw HTTP text. */
export const RATE_LIMIT_USER_MESSAGE =
  "Too many attempts — wait a moment and try again";

type ErrorLike = {
  status?: number;
  message?: string;
};

export function userFacingApiError(
  err: unknown,
  fallback = "Something went wrong. Try again.",
): string {
  if (err && typeof err === "object" && "status" in err) {
    const e = err as ErrorLike;
    if (e.status === 429) return RATE_LIMIT_USER_MESSAGE;
    const msg = (e.message || "").trim();
    if (msg && !/^HTTP \d+/i.test(msg)) return msg;
  }
  if (err instanceof Error && err.message.trim()) return err.message.trim();
  return fallback;
}

export function isRateLimited(err: unknown): boolean {
  return Boolean(
    err && typeof err === "object" && "status" in err && (err as ErrorLike).status === 429,
  );
}
