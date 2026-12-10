import { useThemeColors } from "@/lib/theme/colors";
import { View } from "react-native";
import Svg, { Circle, Path, Rect } from "react-native-svg";

/**
 * A pincer closing on a jade job: a big upper finger and a smaller lower one, both thick at the hinge
 * (left) and tapering to tips that curl in. Same formula as scripts/make_icons.py: keep them in step.
 */
function finger(from: number, to: number, weight: number): string[] {
  const outer: string[] = [];
  const inner: string[] = [];
  for (let i = 0; i <= 60; i++) {
    const f = i / 60; // 0 at the hinge, 1 at the tip
    const deg = from + (to - from) * f;
    const rc = 13.5 - 6 * Math.max(0, (f - 0.7) / 0.3) ** 2; // centre line curls in near the tip
    const t = weight * (11 * (1 - f) ** 0.8 + 0.6);
    const c = Math.cos((deg * Math.PI) / 180);
    const sn = Math.sin((deg * Math.PI) / 180);
    outer.push(`${(34 + (rc + t / 2) * c).toFixed(2)} ${(32 + (rc + t / 2) * sn).toFixed(2)}`);
    inner.unshift(`${(34 + (rc - t / 2) * c).toFixed(2)} ${(32 + (rc - t / 2) * sn).toFixed(2)}`);
  }
  return [...outer, ...inner];
}
function clawPath(): string {
  const upper = finger(170, 335, 1);
  const lower = finger(190, 40, 0.8);
  return `M${upper.join(" L")} Z M${lower.join(" L")} Z`;
}
const CLAW = clawPath();

export function LogoMark({ size = 30 }: { size?: number }) {
  const colors = useThemeColors();
  return (
    <View accessibilityLabel="OpenJobClaw" accessibilityRole="image" style={{ width: size, height: size }}>
      <Svg width={size} height={size} viewBox="0 0 64 64">
        <Rect width={64} height={64} rx={15} fill={colors.ink} />
        <Path d={CLAW} fill={colors.paper} strokeLinejoin="round" stroke={colors.paper} strokeWidth={1.5} />
        <Circle cx={20.5} cy={32} r={6.4} fill={colors.paper} />
        <Circle cx={33} cy={32} r={4} fill={colors["jade-bright"]} />
      </Svg>
    </View>
  );
}
