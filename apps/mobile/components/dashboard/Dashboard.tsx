import { CountUp } from "@/components/motion/CountUp";
import { useReducedMotion } from "@/lib/motion/useReducedMotion";
import { useThemeColors } from "@/lib/theme/colors";
import { fontSizes } from "@/lib/theme/type";
import { useEffect, type ReactNode } from "react";
import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from "react-native";
import Animated, { Easing, useAnimatedStyle, useSharedValue, withDelay, withTiming } from "react-native-reanimated";

const EASE_OUT = Easing.bezier(0.23, 1, 0.32, 1);
export const DARK = "#14171A";
export const JADE_BRIGHT = "#3FBF93";
/** Text on the fixed dark hero; the hero stays dark in both themes, so this never flips. */
export const ON_DARK = "#FFFFFF";

/** White surface with soft layered shadow instead of a border: depth without lines. */
export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const theme = useThemeColors();
  return <View style={[styles.card, { backgroundColor: theme.surface }, style]}>{children}</View>;
}

/** Section heading with an optional trailing element (e.g. "See all"). */
export function SectionHead({ title, right }: { title: string; right?: ReactNode }) {
  const theme = useThemeColors();
  return (
    <View style={styles.sectionHead}>
      <Text accessibilityRole="header" style={[styles.sectionTitle, { color: theme.ink }]}>
        {title}
      </Text>
      {right}
    </View>
  );
}

/**
 * Bar that grows from its base on mount. Data loads once per visit, so it earns one short
 * entrance: scale from 0.04 (never 0) with ease-out, 30ms stagger. Reduced motion: static.
 */
function GrowBar({
  ratio,
  index,
  color,
  axis,
  thickness,
}: {
  ratio: number;
  index: number;
  color: string;
  axis: "x" | "y";
  thickness: number;
}) {
  const reduceMotion = useReducedMotion();
  const p = useSharedValue(reduceMotion ? 1 : 0.04);
  useEffect(() => {
    p.set(reduceMotion ? 1 : withDelay(index * 30, withTiming(1, { duration: 420, easing: EASE_OUT })));
  }, [p, index, reduceMotion, ratio]);
  const anim = useAnimatedStyle(() =>
    axis === "y" ? { transform: [{ scaleY: p.get() }] } : { transform: [{ scaleX: p.get() }] },
  );
  const pct = `${Math.max(4, Math.round(ratio * 100))}%` as const;
  return (
    <Animated.View
      style={[
        axis === "y"
          ? { width: thickness, height: pct, transformOrigin: "bottom" }
          : { height: thickness, width: pct, transformOrigin: "left" },
        { backgroundColor: color, borderRadius: thickness / 2 },
        anim,
      ]}
    />
  );
}

/** Seven-day activity bars. The last bar is today and gets the accent. */
export function WeekBars({ values, labels, onDark = false }: { values: number[]; labels: string[]; onDark?: boolean }) {
  const theme = useThemeColors();
  const max = Math.max(1, ...values);
  const idle = onDark ? "rgba(255,255,255,0.16)" : theme.divider;
  const label = onDark ? "rgba(255,255,255,0.5)" : theme.muted;
  return (
    <View
      accessible
      accessibilityLabel={`Applications per day this week: ${values.join(", ")}`}
      style={styles.weekRow}
    >
      {values.map((v, i) => {
        const today = i === values.length - 1;
        return (
          <View key={i} style={styles.weekCol}>
            <View style={styles.weekTrack}>
              <GrowBar
                ratio={v / max}
                index={i}
                axis="y"
                thickness={10}
                color={today ? JADE_BRIGHT : v > 0 ? (onDark ? "rgba(255,255,255,0.55)" : theme.ink) : idle}
              />
            </View>
            <Text style={[styles.weekLabel, { color: today ? (onDark ? "#FFFFFF" : theme.ink) : label }]}>{labels[i]}</Text>
          </View>
        );
      })}
    </View>
  );
}

/** Pipeline funnel: one row per stage, bar proportional to the largest stage. */
export function Funnel({ stages }: { stages: { label: string; value: number; hint?: string }[] }) {
  const theme = useThemeColors();
  const max = Math.max(1, ...stages.map((s) => s.value));
  return (
    <View style={styles.funnel}>
      {stages.map((s, i) => (
        <View key={s.label} style={styles.funnelRow} accessible accessibilityLabel={`${s.label}: ${s.value}`}>
          <View style={styles.funnelTop}>
            <Text style={[styles.funnelLabel, { color: theme.ink }]}>{s.label}</Text>
            <CountUp value={s.value} style={[styles.funnelValue, { color: theme.ink }]} />
          </View>
          <View style={[styles.funnelTrack, { backgroundColor: theme.divider }]}>
            <GrowBar ratio={s.value / max} index={i} axis="x" thickness={8} color={i === 0 ? theme.ink : theme.jade} />
          </View>
          {s.hint ? <Text style={[styles.funnelHint, { color: theme.muted }]}>{s.hint}</Text> : null}
        </View>
      ))}
    </View>
  );
}

/** Labelled 0–100 meter for sub-scores (resume content, format, keywords…). */
export function Meter({ label, value }: { label: string; value: number }) {
  const theme = useThemeColors();
  const v = Math.max(0, Math.min(100, Math.round(value)));
  return (
    <View style={styles.meter} accessible accessibilityLabel={`${label}: ${v} out of 100`}>
      <View style={styles.funnelTop}>
        <Text style={[styles.meterLabel, { color: theme.muted }]}>{label}</Text>
        <Text style={[styles.meterValue, { color: theme.ink }]}>{v}</Text>
      </View>
      <View style={[styles.funnelTrack, { backgroundColor: theme.divider }]}>
        <GrowBar ratio={v / 100} index={0} axis="x" thickness={6} color={v >= 70 ? theme.jade : theme.ink} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 24,
    padding: 18,
    shadowColor: "#14171A",
    shadowOpacity: 0.06,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 6 },
    elevation: 2,
  },
  sectionHead: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 12 },
  sectionTitle: { fontFamily: "SpaceGrotesk_600SemiBold", fontSize: 18, fontWeight: "600" },
  weekRow: { flexDirection: "row", justifyContent: "space-between", height: 92 },
  weekCol: { alignItems: "center", flex: 1, gap: 6 },
  weekTrack: { flex: 1, justifyContent: "flex-end" },
  weekLabel: { fontSize: fontSizes.label, fontWeight: "600" },
  funnel: { gap: 14 },
  funnelRow: { gap: 6 },
  funnelTop: { flexDirection: "row", justifyContent: "space-between", alignItems: "baseline" },
  funnelLabel: { fontSize: 14, fontWeight: "600" },
  funnelValue: { fontFamily: "SpaceGrotesk_700Bold", fontSize: 16, fontWeight: "700", fontVariant: ["tabular-nums"] },
  funnelTrack: { height: 8, borderRadius: 4, overflow: "hidden" },
  funnelHint: { fontSize: 12 },
  meter: { gap: 6 },
  meterLabel: { fontSize: 13, fontWeight: "500" },
  meterValue: { fontFamily: "SpaceGrotesk_600SemiBold", fontSize: 13, fontWeight: "600", fontVariant: ["tabular-nums"] },
});
