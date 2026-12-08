import { describe, expect, it } from "vitest";
import { consentChannels } from "./channels";

describe("consentChannels", () => {
  it("adds browser_form only when career sites are opted in", () => {
    expect(consentChannels(false)).toEqual(["hireasian_inplatform"]);
    expect(consentChannels(true)).toEqual(["hireasian_inplatform", "browser_form"]);
  });
});
