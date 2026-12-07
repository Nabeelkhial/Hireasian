import { describe, expect, it } from "vitest";
import { buildMatchPillars, resumeAnalysisFocusParams } from "./matchPillars";

const dim = (key: string, available = true) => ({
  key,
  label: key,
  score: available ? 0.5 : null,
  note: "n",
  available,
});

describe("buildMatchPillars", () => {
  it("returns empty pillars for no payload", () => {
    expect(buildMatchPillars(null)).toEqual({ matched: [], missing: [], logistics: [], hasData: false });
    expect(buildMatchPillars({}).hasData).toBe(false);
  });

  it("splits skills and logistics, dedupes, and drops matched from missing", () => {
    const p = buildMatchPillars({
      skills_matched: ["Python", "python", " SQL "],
      skills_missing: ["Kubernetes", "sql", "", "Go"],
      dimensions: [
        dim("required_skills"),
        dim("experience"),
        dim("seniority"),
        dim("location"),
        dim("salary", false),
        dim("employment"),
      ],
    });
    expect(p.matched).toEqual(["Python", "SQL"]);
    expect(p.missing).toEqual(["Kubernetes", "Go"]);
    expect(p.logistics.map((d) => d.key)).toEqual(["location", "salary", "employment"]);
    expect(p.hasData).toBe(true);
  });

  it("caps each skill list at 12", () => {
    const many = Array.from({ length: 30 }, (_, i) => `s${i}`);
    expect(buildMatchPillars({ skills_missing: many }).missing).toHaveLength(12);
  });

  it("builds focus params", () => {
    expect(resumeAnalysisFocusParams("j1", "Kubernetes")).toEqual({ id: "j1", focus: "Kubernetes" });
  });
});
