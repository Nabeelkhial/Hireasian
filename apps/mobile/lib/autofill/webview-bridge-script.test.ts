import { describe, expect, it } from "vitest";
import {
  BRIDGE_FORBIDDEN_TOKENS,
  BRIDGE_REQUIRED_FILL_TOKENS,
  buildFillFieldsScript,
  buildScanFieldsScript,
} from "./webview-bridge-script";

describe("webview bridge scripts", () => {
  it("SCAN_FIELDS never touches cookies/storage/submit", () => {
    const script = buildScanFieldsScript();
    for (const token of BRIDGE_FORBIDDEN_TOKENS) {
      expect(script).not.toContain(token);
    }
    expect(script).toContain("SCAN_FIELDS_RESULT");
    expect(script).toContain("data-ha-field-id");
  });

  it("FILL_FIELDS uses prototype setters + input/change/blur and never submits", () => {
    const script = buildFillFieldsScript([
      {
        fieldId: "ha-1",
        value: "Ada",
        inputType: "text",
        status: "ready",
      },
    ]);
    for (const token of BRIDGE_FORBIDDEN_TOKENS) {
      expect(script).not.toContain(token);
    }
    for (const token of BRIDGE_REQUIRED_FILL_TOKENS) {
      expect(script).toContain(token);
    }
    expect(script.toLowerCase()).not.toContain("click();");
    expect(script).not.toMatch(/Submit application/i);
  });
});
