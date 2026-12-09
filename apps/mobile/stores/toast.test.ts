import { afterEach, describe, expect, it, vi } from "vitest";
import { toast, useToast } from "./toast";

afterEach(() => {
  useToast.getState().hide();
  vi.useRealTimers();
});

describe("toast store", () => {
  it("auto-hides after 5s, 8s with an action, and pauses while pressed", () => {
    vi.useFakeTimers();
    toast("Saved");
    vi.advanceTimersByTime(4999);
    expect(useToast.getState().current?.message).toBe("Saved");
    vi.advanceTimersByTime(1);
    expect(useToast.getState().current).toBeNull();

    toast("Removed", { action: { label: "Undo", onPress: () => {} } });
    vi.advanceTimersByTime(7000);
    useToast.getState().pause();
    vi.advanceTimersByTime(20000);
    expect(useToast.getState().current?.message).toBe("Removed");
    useToast.getState().resume();
    vi.advanceTimersByTime(8000);
    expect(useToast.getState().current).toBeNull();
  });

  it("a new toast replaces the old one and the old timer can't hide it", () => {
    vi.useFakeTimers();
    toast("first");
    vi.advanceTimersByTime(3000);
    toast("second");
    vi.advanceTimersByTime(3000);
    expect(useToast.getState().current?.message).toBe("second");
  });
});
