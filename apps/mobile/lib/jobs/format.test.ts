import { describe, expect, it } from "vitest";
import { humanEnum, joinMeta, locationLabel, postedAge, salaryLabel, workplaceLabel } from "./format";

describe("job format helpers", () => {
  it("formats salary like a human", () => {
    expect(salaryLabel({ salary_min: 120000, salary_max: 150000, salary_currency: "USD", salary_period: "YEAR" })).toBe("$120K–150K/yr");
    expect(salaryLabel({ salary_min: 18, salary_max: 27, salary_currency: "USD", salary_period: "HOUR" })).toBe("$18–27/hr");
    expect(salaryLabel({ salary_min: 65000, salary_max: 80000, salary_currency: "EUR" })).toBe("€65K–80K");
    expect(salaryLabel({ salary_min: 65500, salary_currency: "CHF" })).toBe("CHF 65.5K");
    expect(salaryLabel({})).toBeNull();
  });

  it("humanizes enums and hides unknowns", () => {
    expect(humanEnum("FULL_TIME")).toBe("Full-time");
    expect(humanEnum("senior")).toBe("Senior");
    expect(humanEnum("mid")).toBe("Mid-level");
    expect(humanEnum(null)).toBeNull();
    expect(workplaceLabel({ workplace_type: null })).toBeNull();
    expect(workplaceLabel({ workplace_type: "remote", remote_scope: "worldwide" })).toBe("Remote · Worldwide");
    expect(locationLabel({ location: "  " })).toBeNull();
  });

  it("posted age buckets", () => {
    const now = Date.parse("2026-12-09T12:00:00Z");
    expect(postedAge("2026-12-09T01:00:00Z", now)).toBe("Today");
    expect(postedAge("2026-12-06T12:00:00Z", now)).toBe("3d");
    expect(postedAge("2026-11-18T12:00:00Z", now)).toBe("3w");
    expect(postedAge("2026-08-01T12:00:00Z", now)).toBe("4mo");
    expect(postedAge(null, now)).toBeNull();
    expect(joinMeta("Sales", null, "Berlin", "3d")).toBe("Sales · Berlin · 3d");
  });
});
