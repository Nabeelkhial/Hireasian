import { Platform } from "react-native";
import Svg, { Circle, Path } from "react-native-svg";

// Decorative: hidden from screen readers. On web react-native-svg forwards these to the DOM, so skip them there.
const HIDDEN = Platform.OS === "web" ? {} : { accessibilityElementsHidden: true, importantForAccessibility: "no" as const };

/**
 * One icon set for the whole app: 24-grid outline glyphs, 1.9 stroke, round caps.
 * SVG so they render the same on iOS, Android and web (SF Symbols are iOS-only).
 */
const PATHS = {
  bell: "M6 8a6 6 0 0 1 12 0c0 7 3 8 3 8H3s3-1 3-8M10.3 21a1.9 1.9 0 0 0 3.4 0",
  chevronRight: "m9 6 6 6-6 6",
  arrowUpRight: "M7 17 17 7M8 7h9v9",
  bookmark: "M6.5 3.5h11v17.5L12 17l-5.5 4z",
  briefcase: "M3.5 8.5h17v11h-17zM8.5 8.5V5.5h7v3M3.5 13h17",
  sparkles: "M12 3l1.8 4.7L18.5 9.5l-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.8zM19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z",
  pin: "M12 21s7-6.2 7-11.5A7 7 0 0 0 5 9.5C5 14.8 12 21 12 21z",
  clock: "M12 7v5l3 2",
  check: "m5 12.5 4.5 4.5L19 7.5",
  file: "M6 3h8l4 4v14H6zM14 3v4h4M9 12h6M9 16h6",
  target: "M12 12h.01",
  zap: "M13 2 4 14h7l-1 8 9-12h-7z",
  send: "M21.5 2.5 14.5 21l-3.6-8-8.4-3.4z",
  trend: "m3 17 6-6 4 4 8-8M15 7h6v6",
  settings: "M4 7h9M17 7h3M4 17h3M11 17h9",
  shield: "M12 3 4.5 6v6c0 4.5 3.2 7.6 7.5 9 4.3-1.4 7.5-4.5 7.5-9V6z",
  user: "M4 21a8 8 0 0 1 16 0",
  alert: "M12 8v5M12 16.5h.01",
  eye: "M2.5 12s3.5-6.5 9.5-6.5S21.5 12 21.5 12s-3.5 6.5-9.5 6.5S2.5 12 2.5 12z",
} as const;

export type IconName = keyof typeof PATHS;

export function Icon({
  name,
  size = 20,
  color,
  filled = false,
  strokeWidth = 1.9,
}: {
  name: IconName;
  size?: number;
  color: string;
  filled?: boolean;
  strokeWidth?: number;
}) {
  return (
    <Svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke={color}
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      {...HIDDEN}
    >
      {name === "clock" || name === "target" || name === "alert" ? <Circle cx={12} cy={12} r={name === "target" ? 8.5 : 9} /> : null}
      {name === "target" ? <Circle cx={12} cy={12} r={4.5} /> : null}
      {name === "settings" ? (
        <>
          <Circle cx={15} cy={7} r={2} />
          <Circle cx={9} cy={17} r={2} />
        </>
      ) : null}
      {name === "eye" ? <Circle cx={12} cy={12} r={3} /> : null}
      {name === "pin" ? <Circle cx={12} cy={9.5} r={2.5} /> : null}
      {name === "user" ? <Circle cx={12} cy={8} r={4} fill={filled ? color : "none"} /> : null}
      <Path d={PATHS[name]} fill={filled && name !== "check" ? color : "none"} />
    </Svg>
  );
}
