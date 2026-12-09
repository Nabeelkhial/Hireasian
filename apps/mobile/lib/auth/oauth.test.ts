import { describe, expect, it } from "vitest";
import { authorizeUrl, tokenFromRedirect } from "./oauthUrl";

describe("oauth", () => {
  it("builds the Supabase authorize URL with an encoded redirect", () => {
    expect(authorizeUrl("apple", "hireasian://auth-callback", "https://x.supabase.co")).toBe(
      "https://x.supabase.co/auth/v1/authorize?provider=apple&redirect_to=hireasian%3A%2F%2Fauth-callback",
    );
  });
  it("reads the token from the fragment and errors from the query", () => {
    expect(tokenFromRedirect("hireasian://auth-callback#access_token=abc&expires_in=3600")).toEqual({ token: "abc" });
    expect(tokenFromRedirect("hireasian://auth-callback?error=access_denied&error_description=Denied")).toEqual({
      error: "Denied",
    });
    expect(tokenFromRedirect("hireasian://auth-callback")).toEqual({ error: "Sign-in was cancelled" });
  });
});
