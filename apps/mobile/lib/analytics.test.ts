import { describe, expect, it } from "vitest";
import { scrub } from "./analytics";

describe("analytics scrub", () => {
  it("drops PII keys, key parts and email values", () => {
    expect(scrub({ candidate_email: "a", access_token: "t", first_name: "Ada", phone: "1",
      device_id: "ada@example.com", job_id: "j1", decision: "interested" }))
      .toEqual({ job_id: "j1", decision: "interested" });
  });
});
