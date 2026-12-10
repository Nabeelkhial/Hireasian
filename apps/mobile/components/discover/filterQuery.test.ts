import { describe, expect, it } from "vitest";
import { EMPTY_FILTERS, countActiveFilters, filtersToQuery } from "./filterQuery";

describe("filtersToQuery", () => {
  it("maps only set filters, uppercases codes, turns posted_within into a day-aligned posted_after", () => {
    const now = Date.parse("2026-12-09T15:30:00Z");
    const qs = new URLSearchParams(
      filtersToQuery({ ...EMPTY_FILTERS, q: " product ", country_code: "sg", posted_within: "7" }, { limit: 1, now }),
    );
    expect(qs.get("q")).toBe("product");
    expect(qs.get("country_code")).toBe("SG");
    expect(qs.get("limit")).toBe("1");
    expect(qs.get("posted_after")).toBe("2026-12-02T00:00:00.000Z");
    expect(qs.has("city")).toBe(false);
    expect(countActiveFilters({ ...EMPTY_FILTERS, q: "x", sort: "fit" })).toBe(1);
  });
});

describe("resumePresets", () => {
  it("builds remote, country and top-3-skills presets from the profile", async () => {
    const { resumePresets } = await import("./filterQuery");
    expect(resumePresets({ profile: { country_code: "pk", skills: ["Python", "SQL", "React", "Go"] } })).toEqual([
      { label: "Remote", patch: { workplace_type: "remote" } },
      { label: "In PK", patch: { country_code: "PK" } },
      { label: "My top skills", patch: { skills: "Python,SQL,React" } },
    ]);
    expect(resumePresets({ profile: {}, suggested_country_code: "SG" }).map((p) => p.label)).toEqual(["Remote", "In SG"]);
    expect(resumePresets(null).map((p) => p.label)).toEqual(["Remote"]);
  });
});
