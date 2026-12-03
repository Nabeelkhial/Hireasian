import { describe, expect, it } from "vitest";
import {
  TRACKER_STATUS_LABEL,
  type TrackerStatus,
} from "./tracker";

describe("tracker status labels", () => {
  it("labels submission_unknown honestly", () => {
    expect(TRACKER_STATUS_LABEL.submission_unknown).toMatch(/uncertain/i);
  });

  it("covers autonomous statuses without provider jargon as primary label", () => {
    const statuses: TrackerStatus[] = [
      "queued",
      "submitting",
      "applied",
      "cancelled",
      "revoked",
      "failed_retryable",
      "failed_permanent",
      "submission_unknown",
      "needs_candidate_review",
      "requires_human",
    ];
    for (const s of statuses) {
      expect(TRACKER_STATUS_LABEL[s].length).toBeGreaterThan(2);
      expect(TRACKER_STATUS_LABEL[s]).not.toMatch(/greenhouse|lever|ashby/i);
    }
  });
});
