import { describe, expect, it } from "vitest";
import {
  NORMALIZE_SHARED_VECTORS,
  normalizeScreeningQuestion,
  screeningQuestionHash,
} from "./normalize-question";

describe("normalizeScreeningQuestion", () => {
  it("matches shared API vectors (LinkedIn / Greenhouse / Lever / Ashby / Workable / Workday style)", () => {
    for (const [raw, expected] of NORMALIZE_SHARED_VECTORS) {
      expect(normalizeScreeningQuestion(raw)).toBe(expected);
    }
  });

  it("dedupes asterisk vs question-mark React experience labels to same hash", async () => {
    const a = await screeningQuestionHash("Years of experience with React *");
    const b = await screeningQuestionHash("Years of experience with React?");
    expect(a.normalized).toBe(b.normalized);
    expect(a.hash).toBe(b.hash);
    expect(a.hash).toHaveLength(64);
  });
});
