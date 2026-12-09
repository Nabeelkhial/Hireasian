import { describe, expect, it } from "vitest";
import { diffSnapshots } from "./diff";

describe("diffSnapshots", () => {
  it("baseline emits nothing; later polls emit status, unread and saved changes", () => {
    const a = { apps: { x: "prepared", y: "applied" }, unread: 1, saved: 3 };
    expect(diffSnapshots(null, a)).toEqual([]);
    const b = { apps: { x: "applied", y: "applied", z: "prepared" }, unread: 2, saved: 3 };
    const ev = diffSnapshots(a, b, "t");
    expect(ev.map((e) => e.type)).toEqual(["application.status_changed", "notification.new"]);
    expect(ev[0]).toMatchObject({ id: "x", payload: { from: "prepared", status: "applied" } });
    // Reading notifications (unread drops) is not a new notification.
    expect(diffSnapshots(b, { ...b, unread: 0, saved: 4 }).map((e) => e.type)).toEqual(["saved.changed"]);
  });
});
