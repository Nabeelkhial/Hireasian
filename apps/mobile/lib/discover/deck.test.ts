import { describe, expect, it } from "vitest";
import {
  applyDecision,
  createDeckState,
  decideFromPan,
  undoDecision,
} from "./deck";

const jobs = [
  { id: "a", title: "A" },
  { id: "b", title: "B" },
  { id: "c", title: "C" },
];

describe("decideFromPan", () => {
  it("returns interested when dx > 110", () => {
    expect(decideFromPan(120, 0)).toBe("interested");
  });

  it("returns pass when dx < -110", () => {
    expect(decideFromPan(-120, 0)).toBe("pass");
  });

  it("returns priority when dy < -130", () => {
    expect(decideFromPan(0, -140)).toBe("priority");
  });

  it("prefers horizontal when both exceed thresholds", () => {
    expect(decideFromPan(120, -140)).toBe("interested");
    expect(decideFromPan(-120, -140)).toBe("pass");
  });

  it("returns null under thresholds", () => {
    expect(decideFromPan(50, -50)).toBeNull();
  });
});

describe("applyDecision / undo", () => {
  it("advances the deck and records history", () => {
    let state = createDeckState(jobs);
    state = applyDecision(state, "interested");
    expect(state.index).toBe(1);
    expect(state.history).toEqual([{ jobId: "a", decision: "interested" }]);
    expect(state.toast).toBe("Saved as interested");
  });

  it("undo restores the previous card", () => {
    let state = createDeckState(jobs);
    state = applyDecision(state, "pass");
    state = undoDecision(state);
    expect(state.index).toBe(0);
    expect(state.history).toEqual([]);
    expect(state.toast).toBe("");
  });
});
