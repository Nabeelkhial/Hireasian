// from design/tokens/tokens.json
export const colors = {
  ink: "#14171A",
  paper: "#F6F4EF",
  surface: "#FFFFFF",
  muted: "#5B6168",
  line: "#DCD7CC",
  divider: "#EFECE5",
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

export type ColorToken = keyof typeof colors;
