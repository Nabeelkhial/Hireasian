import { describe, expect, it } from "vitest";
import { authorizeUrl, tokenFromRedirect } from "./oauthUrl";

describe("oauth", () => {
  it("builds the Supabase authorize URL with an encoded redirect", () => {
    expect(authorizeUrl("apple", "openjobclaw://auth-callback", "https://x.supabase.co")).toBe(
      "https://x.supabase.co/auth/v1/authorize?provider=apple&redirect_to=openjobclaw%3A%2F%2Fauth-callback",
    );
  });
  it("reads the token from the fragment and errors from the query", () => {
    expect(tokenFromRedirect("openjobclaw://auth-callback#access_token=abc&expires_in=3600")).toEqual({ token: "abc" });
    expect(tokenFromRedirect("openjobclaw://auth-callback?error=access_denied&error_description=Denied")).toEqual({
      error: "Denied",
    });
    expect(tokenFromRedirect("openjobclaw://auth-callback")).toEqual({ error: "Sign-in was cancelled" });
  });
});
