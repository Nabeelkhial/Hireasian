export {
  colors,
  colorsDark,
  themeColors,
  type ColorToken,
  type ColorDarkToken,
} from "./colors";
export {
  easing,
  duration,
  spring,
  type SpringToken,
} from "./motion";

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
  heading: "20px",
  title: "24px",
  headline: "30px",
  display: "34px",
} as const;

export const letterSpacing = {
  display: "-0.025em",
  title: "-0.02em",
  body: "0",
} as const;

export const radius = {
  sm: "8px",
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

export const shadow = {
  swipeCard: "0 1px 2px rgba(20,23,26,.06), 0 12px 32px rgba(20,23,26,.10)",
  welcomeCard: "0 18px 36px rgba(4,40,30,.35)",
  lift: "0 2px 8px rgba(20,23,26,.08)",
} as const;
