export { colors, type ColorToken } from "./colors";

// from design/tokens/tokens.json
export const fonts = {
  display: "'Space Grotesk', system-ui, sans-serif",
  body: "Inter, system-ui, sans-serif",
} as const;

export const fontSize = {
  label: "12px",
  small: "13px",
  body: "15px",
  lead: "16px",
  title: "24px",
  headline: "30px",
  display: "34px",
} as const;

export const radius = {
  tag: "999px",
  button: "14px",
  input: "14px",
  card: "20px",
  swipeCard: "24px",
  panel: "28px",
} as const;

export const space = {
  unit: "8px",
  screenX: "24px",
  section: "24px",
  card: "16px",
} as const;

export const size = {
  touch: "44px",
  buttonPrimary: "56px",
  buttonSecondary: "52px",
  header: "56px",
  tabBar: "84px",
  statusArea: "44px",
  frameW: "390px",
  frameH: "844px",
} as const;
