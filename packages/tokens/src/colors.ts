// from design/tokens/tokens.json
export const colors = {
  ink: "#14171A",
  paper: "#F5F5F3",
  surface: "#FFFFFF",
  surfaceElevated: "#FFFFFF",
  muted: "#5B6168",
  line: "#E4E4E0",
  divider: "#EDEDEA",
  jade: "#0F7A5C",
  "jade-dark": "#0B5C45",
  "jade-bright": "#3FBF93",
  danger: "#B4432B",
  "tint-green": "#E3F1EC",
  "on-tint-green": "#0B5C45",
  "tint-amber": "#FBF1DC",
  "on-tint-amber": "#7A4F00",
  "tint-red": "#FBE7E2",
  "on-tint-red": "#9A3A24",
  "tint-blue": "#E4EBFB",
  "on-tint-blue": "#1C3F9E",
} as const;

/** Obsidian / stepped-slate dark roles — opt-in via theme, not default. */
export const colorsDark = {
  ink: "#F4F6F8",
  paper: "#0B0D12",
  surface: "#12161F",
  surfaceElevated: "#191F2C",
  muted: "#9AA3AD",
  line: "#2A3140",
  divider: "#1C2230",
  jade: "#3FBF93",
  "jade-dark": "#0F7A5C",
  "jade-bright": "#6AD4AD",
  danger: "#E06B55",
  "tint-green": "#14352C",
  "on-tint-green": "#6AD4AD",
  "tint-amber": "#3A2E14",
  "on-tint-amber": "#F0C56D",
  "tint-red": "#3A1C18",
  "on-tint-red": "#F0A090",
  "tint-blue": "#1A2438",
  "on-tint-blue": "#8FB0F5",
} as const;

export type ColorToken = keyof typeof colors;
export type ColorDarkToken = keyof typeof colorsDark;

export function themeColors(mode: "light" | "dark" = "light") {
  return mode === "dark" ? colorsDark : colors;
}
