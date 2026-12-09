/** Pure URL helpers for Supabase OAuth (no Expo imports, so vitest can load them). */

export type OAuthProvider = "google" | "apple";

export function authorizeUrl(provider: OAuthProvider, redirectTo: string, base: string): string {
  return `${base}/auth/v1/authorize?provider=${provider}&redirect_to=${encodeURIComponent(redirectTo)}`;
}

/** Supabase's implicit flow returns tokens in the URL fragment; errors come back as error_description. */
export function tokenFromRedirect(url: string): { token: string } | { error: string } {
  const hash = url.includes("#") ? url.slice(url.indexOf("#") + 1) : "";
  const query = url.includes("?") ? url.slice(url.indexOf("?") + 1).split("#")[0] : "";
  const params = new URLSearchParams(`${query}&${hash}`);
  const token = params.get("access_token");
  if (token) return { token };
  return { error: params.get("error_description") || "Sign-in was cancelled" };
}
