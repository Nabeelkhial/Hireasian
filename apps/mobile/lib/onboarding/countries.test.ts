import { describe, expect, it } from "vitest";
import {
  ALL_COUNTRIES,
  ASIA_REGIONS,
  COUNTRY_OPTIONS,
  searchCountries,
} from "./countries";

describe("country registry", () => {
  it("includes all design Asia markets (51-ish)", () => {
    const asia = ASIA_REGIONS.flatMap((r) => r.list);
    expect(asia).toContain("Singapore");
    expect(asia).toContain("Timor-Leste");
    expect(asia).toContain("Kazakhstan");
    expect(asia).toContain("United Arab Emirates");
    expect(asia).toContain("Türkiye");
    expect(asia.length).toBeGreaterThanOrEqual(50);
  });

  it("exposes 148+ countries worldwide", () => {
    expect(ALL_COUNTRIES.length).toBeGreaterThanOrEqual(190);
    expect(ALL_COUNTRIES).toContain("Nigeria");
    expect(ALL_COUNTRIES).toContain("Brazil");
    expect(ALL_COUNTRIES).toContain("Germany");
  });

  it("COUNTRY_OPTIONS is Asia + popular diaspora", () => {
    expect(COUNTRY_OPTIONS).toContain("Singapore");
    expect(COUNTRY_OPTIONS).toContain("United States");
    expect(COUNTRY_OPTIONS.length).toBeGreaterThan(50);
  });

  it("searchCountries finds Nepal and empty for nonsense", () => {
    const hits = searchCountries("nep");
    expect(hits[0]?.list).toContain("Nepal");
    expect(searchCountries("zzzzzxx")).toEqual([]);
  });
});
