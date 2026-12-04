import { describe, expect, it } from "vitest";
import { isPasswordStrongEnough, passwordContinueLabel } from "./passwordPolicy";

describe("passwordPolicy", () => {
  it("requires at least 8 characters", () => {
    expect(isPasswordStrongEnough("1234567")).toBe(false);
    expect(isPasswordStrongEnough("12345678")).toBe(true);
  });

  it("returns disabled labels for weak passwords", () => {
    expect(passwordContinueLabel("")).toMatch(/add a password/i);
    expect(passwordContinueLabel("short")).toMatch(/8 characters/i);
    expect(passwordContinueLabel("longenough")).toBeNull();
  });
});