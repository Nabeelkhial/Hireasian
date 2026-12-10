import { apiPost } from "@/lib/api";
import type { AuthResponse } from "@/lib/auth/candidateAuth";
import * as Linking from "expo-linking";
import * as WebBrowser from "expo-web-browser";
import { authorizeUrl, tokenFromRedirect, type OAuthProvider } from "./oauthUrl";

export type { OAuthProvider };

const SUPABASE_URL = (process.env.EXPO_PUBLIC_SUPABASE_URL ?? "").replace(/\/$/, "");

/** Buttons hide themselves until the Supabase project URL is set for this build. */
export const oauthConfigured = Boolean(SUPABASE_URL);

/**
 * Google / Apple via Supabase Auth in the system browser, then exchanged for a OpenJobClaw session.
 * ponytail: web flow for both; native Sign in with Apple (expo-apple-authentication) is the iOS upgrade.
 * Returns null when the user closes the browser.
 */
export async function signInWithProvider(provider: OAuthProvider): Promise<AuthResponse | null> {
  const redirectTo = Linking.createURL("auth-callback");
  const res = await WebBrowser.openAuthSessionAsync(authorizeUrl(provider, redirectTo, SUPABASE_URL), redirectTo);
  if (res.type !== "success") return null;
  const parsed = tokenFromRedirect(res.url);
  if ("error" in parsed) throw new Error(parsed.error);
  return apiPost<AuthResponse>("/api/v1/auth/supabase", { access_token: parsed.token });
}
