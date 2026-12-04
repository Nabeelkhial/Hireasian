/**
 * Resolve the candidate API base URL.
 * Release / beta-production builds fail closed — never silently fall back to localhost.
 */

const LOCAL_FALLBACK = "http://127.0.0.1:8000";

const LOCAL_HOST_RE = /^https?:\/\/(localhost|127\.0\.0\.1|10\.0\.2\.2)(:\d+)?(\/|$)/i;

export type ResolveApiUrlOptions = {
  /** Explicit env value (defaults to process.env.EXPO_PUBLIC_API_URL). */
  envUrl?: string | undefined;
  /** Release build when false. Defaults to global `__DEV__`. */
  isDev?: boolean;
  /** When true (beta/production profile), reject missing or non-HTTPS URLs. */
  requireHttpsProduction?: boolean;
};

function readDevFlag(explicit?: boolean): boolean {
  if (explicit !== undefined) return explicit;
  if (typeof __DEV__ !== "undefined") return Boolean(__DEV__);
  // Node / Vitest (no Metro __DEV__): allow local fallback unless NODE_ENV=production.
  return process.env.NODE_ENV !== "production";
}

export function isLocalApiUrl(url: string): boolean {
  return LOCAL_HOST_RE.test(url.trim());
}

/**
 * Returns the API base URL.
 * @throws Error in release builds when EXPO_PUBLIC_API_URL is missing, local, or non-HTTPS (beta).
 */
export function resolveApiUrl(options: ResolveApiUrlOptions = {}): string {
  const raw = (options.envUrl ?? process.env.EXPO_PUBLIC_API_URL ?? "").trim();
  const isDev = readDevFlag(options.isDev);
  const requireHttps =
    options.requireHttpsProduction ??
    ((process.env.EXPO_PUBLIC_BETA_MODE || "").trim() === "1" ||
      (process.env.EXPO_PUBLIC_REQUIRE_HTTPS_API || "").trim() === "1");

  if (!raw) {
    if (isDev) return LOCAL_FALLBACK;
    throw new Error(
      "EXPO_PUBLIC_API_URL is required in release builds. Set an HTTPS API URL in EAS Secrets.",
    );
  }

  // Beta / production: never localhost and never plain HTTP.
  // Lab e2e-android may set an explicit http://127.0.0.1 URL without beta flags.
  if (!isDev && requireHttps) {
    if (isLocalApiUrl(raw)) {
      throw new Error(
        "EXPO_PUBLIC_API_URL must not point at localhost in beta/production builds.",
      );
    }
    if (!raw.toLowerCase().startsWith("https://")) {
      throw new Error(
        "EXPO_PUBLIC_API_URL must be HTTPS for beta/production builds.",
      );
    }
  }

  return raw.replace(/\/$/, "");
}
