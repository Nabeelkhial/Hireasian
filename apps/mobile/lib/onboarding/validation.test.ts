import { describe, expect, it } from "vitest";
import { basicsContinueLabel, isValidEmail } from "./validation";

describe("isValidEmail", () => {
  it("accepts a normal email", () => {
    expect(isValidEmail("name@example.com")).toBe(true);
  });

  it("rejects incomplete emails", () => {
    expect(isValidEmail("name@")).toBe(false);
    expect(isValidEmail("not-an-email")).toBe(false);
    expect(isValidEmail("")).toBe(false);
  });
});

describe("basicsContinueLabel", () => {
  const ready = {
    first: "Ada",
    last: "Wong",
    email: "ada@example.com",
    password: "password1",
    country: "Singapore",
    consents: true,
    authMode: "create" as const,
  };

  it("returns null when ready", () => {
    expect(basicsContinueLabel(ready)).toBeNull();
  });

  it("asks for first name first", () => {
    expect(basicsContinueLabel({ ...ready, first: "" })).toBe(
      "Add your first name to continue",
    );
  });

  it("asks for valid email", () => {
    expect(basicsContinueLabel({ ...ready, email: "bad" })).toBe(
      "Add a valid email to continue",
    );
  });

  it("asks for country", () => {
    expect(basicsContinueLabel({ ...ready, country: "" })).toBe(
      "Choose a country to continue",
    );
  });

  it("asks for consents", () => {
    expect(basicsContinueLabel({ ...ready, consents: false })).toBe(
      "Accept the required consents to continue",
    );
  });
});
