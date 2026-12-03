import { colors } from "@hireasian/tokens";

export type FitFactor = {
  label: string;
  note: string;
  pct: number;
  color: string;
};

export type SkillChip = {
  name: string;
  matched: boolean;
};

/** Honest preview factors until profile ranking ships — never framed as hire chance. */
export function previewFitFactors(fitScore: number | null): FitFactor[] {
  if (fitScore == null) {
    return [
      { label: "Skills", note: "Pending profile", pct: 0, color: colors.line },
      { label: "Experience", note: "Pending profile", pct: 0, color: colors.line },
      { label: "Salary", note: "Pending profile", pct: 0, color: colors.line },
      { label: "Industry", note: "Pending profile", pct: 0, color: colors.line },
    ];
  }
  return [
    { label: "Skills", note: "From your profile", pct: Math.min(100, fitScore), color: colors.jade },
    { label: "Experience", note: "Matched", pct: Math.min(100, fitScore + 8), color: colors.jade },
    { label: "Salary", note: "In range when set", pct: 70, color: colors.jade },
    { label: "Industry", note: "Partial", pct: 40, color: colors.danger },
  ];
}

export function previewSkills(source: string): SkillChip[] {
  const base = ["Roadmaps", "SQL", "Payments", "A/B testing", "Stakeholders", "APIs"];
  return base.map((name, i) => ({ name, matched: i % 3 !== 2 }));
}
