import { describe, expect, it, vi } from "vitest";
import { serializeExportPayload, shareExportPayload } from "./exportShare";

describe("shareExportPayload", () => {
  it("shares pretty-printed JSON through the injected Share.share", async () => {
    const share = vi.fn().mockResolvedValue({ action: "sharedAction" });
    const payload = { profile: { email: "a@b.co" }, applications: [{ id: 1 }] };
    const res = await shareExportPayload(payload, share);
    expect(res.ok).toBe(true);
    expect(share).toHaveBeenCalledTimes(1);
    const arg = share.mock.calls[0][0] as { message: string };
    expect(arg.message).toBe(JSON.stringify(payload, null, 2));
    expect(res.bytes).toBe(arg.message.length);
  });

  it("serializes with 2-space indent", () => {
    expect(serializeExportPayload({ a: 1 })).toBe('{\n  "a": 1\n}');
  });

  it("returns a recoverable error when the share sheet throws", async () => {
    const share = vi.fn().mockRejectedValue(new Error("Share unavailable"));
    const res = await shareExportPayload({ a: 1 }, share);
    expect(res).toEqual({ ok: false, error: "Share unavailable" });
  });

  it("rejects empty payloads without calling share", async () => {
    const share = vi.fn();
    expect((await shareExportPayload(null, share)).ok).toBe(false);
    expect((await shareExportPayload(undefined, share)).ok).toBe(false);
    expect(share).not.toHaveBeenCalled();
  });

  it("handles unserializable payloads (circular)", async () => {
    const share = vi.fn();
    const circular: Record<string, unknown> = {};
    circular.self = circular;
    const res = await shareExportPayload(circular, share);
    expect(res.ok).toBe(false);
    expect(res.error).toBeTruthy();
    expect(share).not.toHaveBeenCalled();
  });
});
