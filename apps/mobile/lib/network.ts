/** Lightweight offline detection without NetInfo dependency. */

export function isLikelyOfflineError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message.toLowerCase() : String(err).toLowerCase();
  return (
    msg.includes("network request failed") ||
    msg.includes("failed to fetch") ||
    msg.includes("network error") ||
    msg.includes("offline") ||
    msg.includes("internet")
  );
}

export function isBrowserOffline(): boolean {
  try {
    // RN web / browsers
    if (typeof navigator !== "undefined" && "onLine" in navigator) {
      return navigator.onLine === false;
    }
  } catch {
    // ignore
  }
  return false;
}
