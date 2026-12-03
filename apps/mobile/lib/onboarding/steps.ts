export type ChipMultiStep = {
  kind: "chips-multi";
  title: string;
  sub: string;
  field:
    | "roles"
    | "locations"
    | "workModes"
    | "industries"
    | "skills"
    | "spokenLanguages";
  options: string[];
  max?: number;
};

export type ChipSingleStep = {
  kind: "chips-single";
  title: string;
  sub: string;
  field:
    | "seniority"
    | "salaryBand"
    | "rightToWork"
    | "lookingStatus"
    | "careerStage"
    | "nextGoal"
    | "noticePeriod"
    | "englishLevel";
  options: string[];
};

export type ToggleStep = {
  kind: "toggles";
  title: string;
  sub: string;
  items: { key: "showProfile" | "shareWithEmployers" | "emailTips"; label: string }[];
};

export type SummaryStep = {
  kind: "summary";
  title: string;
  sub: string;
};

export type PreferencesBundleStep = {
  kind: "preferences-bundle";
  title: string;
  sub: string;
};

export type OnboardingStepDef =
  | ChipMultiStep
  | ChipSingleStep
  | ToggleStep
  | SummaryStep
  | PreferencesBundleStep;

/** Ultimate design Phase 3 — 4 momentum beats (Aha! under ~90s). */
export const MOMENTUM_TOTAL = 4;

export const ROLE_OPTIONS = [
  "Product manager",
  "Senior product manager",
  "Product lead",
  "Software engineer",
  "Backend engineer",
  "Frontend engineer",
  "Designer",
  "Data analyst",
  "Marketing",
  "Operations",
  "Business analyst",
] as const;

export const WORK_MODE_OPTIONS = [
  "Remote",
  "Hybrid",
  "On-site",
  "Anywhere (remote)",
] as const;

/** Global markets — never Asia-only. */
export const LOCATION_OPTIONS = [
  "London",
  "San Francisco",
  "New York",
  "Berlin",
  "Dubai",
  "Singapore",
  "Tokyo",
  "Sydney",
  "Toronto",
  "Remote",
  "Hong Kong",
  "Bangalore",
] as const;

export const RIGHT_TO_WORK_OPTIONS = [
  "Citizen / permanent resident",
  "Work visa or permit",
  "Would need sponsorship",
  "Student visa",
  "Prefer not to say",
  "Skip for now",
] as const;

/**
 * Momentum route map:
 * 1 Account · 2 Resume drop · 3 Global preferences · 4 Activation + privacy
 */
export const ONBOARDING_STEPS: Record<number, OnboardingStepDef> = {
  3: {
    kind: "preferences-bundle",
    title: "Set your global preferences",
    sub: "Role, cities, and work style. Right-to-work is optional — we never guess it or use it to lower match-1.0.",
  },
  4: {
    kind: "summary",
    title: "You're ready to swipe",
    sub: "Discover next. Fit scores explain profile match — not a chance of getting hired. Every application still needs your approval before we call it Applied.",
  },
};

export const PRIVACY_TOGGLES: ToggleStep["items"] = [
  { key: "showProfile", label: "Show my profile to verified employers" },
  {
    key: "shareWithEmployers",
    label: "Allow sharing application materials I approve",
  },
  { key: "emailTips", label: "Email me career tips (optional)" },
];
