import { useReducedMotion } from "@/lib/motion/useReducedMotion";
import { useThemeColors, type ThemeColors } from "@/lib/theme/colors";
import { space } from "@hireasian/tokens";
import { useEffect, useMemo, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from "react-native-reanimated";
import { fontSizes, radii } from "@/lib/theme/type";

export const ANALYZE_STAGES = [
  { key: "read", label: "Reading the job requirements" },
  { key: "compare", label: "Comparing them with evidence on your resume" },
  { key: "suggest", label: "Preparing suggestions you can accept or skip" },
] as const;

type Props = {
  /** Milliseconds before the narration moves to the next stage. */
  stepMs?: number;
  title?: string;
};

function Shimmer1px({ colors }: { colors: ThemeColors }) {
  const x = useSharedValue(-1);
  useEffect(() => {
    x.value = withRepeat(withTiming(1, { duration: 1400, easing: Easing.inOut(Easing.quad) }), -1, false);
  }, [x]);
  const anim = useAnimatedStyle(() => ({
    transform: [{ translateX: `${x.value * 100}%` as unknown as number }],
  }));
  return (
    <View style={[styles.track, { backgroundColor: colors.line }]}>
      <Animated.View style={[styles.bar, { backgroundColor: colors.jade }, anim]} />
    </View>
  );
}

/**
 * Narrated 3-stage progress for AI analysis. The server call is a single
 * request, so stages are narration of the work — not measured progress.
 * Reduced motion: static stage labels, no timers or shimmer.
 */
export function NarratedAnalyzeStepper({ stepMs = 2800, title = "Analysing your resume for this job" }: Props) {
  const colors = useThemeColors();
  const reduced = useReducedMotion();
  const styles2 = useMemo(() => makeStyles(colors), [colors]);
  const [active, setActive] = useState(0);

  useEffect(() => {
    if (reduced) return;
    const t = setInterval(() => {
      setActive((a) => Math.min(a + 1, ANALYZE_STAGES.length - 1));
    }, stepMs);
    return () => clearInterval(t);
  }, [reduced, stepMs]);

  return (
    <View
      style={styles2.wrap}
      accessibilityRole="progressbar"
      accessibilityLabel={`${title}. ${reduced ? "Three steps: " + ANALYZE_STAGES.map((s) => s.label).join(", ") : ANALYZE_STAGES[active].label}`}
      accessibilityLiveRegion="polite"
    >
      <Text style={styles2.title}>{title}</Text>
      {ANALYZE_STAGES.map((s, i) => {
        const state = reduced ? "static" : i < active ? "done" : i === active ? "active" : "todo";
        return (
          <View key={s.key} style={styles2.stage}>
            <Text style={styles2.marker}>
              {state === "done" ? "✓" : state === "active" ? "●" : state === "static" ? `${i + 1}.` : "○"}
            </Text>
            <View style={styles2.stageBody}>
              <Text
                style={[
                  styles2.stageLabel,
                  (state === "todo") && { color: colors.muted },
                  state === "done" && { color: colors.muted },
                ]}
              >
                {s.label}
              </Text>
              {state === "active" ? <Shimmer1px colors={colors} /> : null}
            </View>
          </View>
        );
      })}
      <Text style={styles2.note}>Nothing is changed on your resume while this runs.</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  track: { height: 1, overflow: "hidden", marginTop: 6 },
  bar: { height: 1, width: "40%" },
});

const makeStyles = (c: ThemeColors) =>
  StyleSheet.create({
    wrap: {
      backgroundColor: c.surface,
      borderRadius: radii.card,
      borderWidth: 1,
      borderColor: c.line,
      padding: parseInt(space.card, 10),
      gap: 12,
      flexShrink: 0,
    },
    title: { fontFamily: "SpaceGrotesk_600SemiBold", fontSize: fontSizes.lead, fontWeight: "600", color: c.ink },
    stage: { flexDirection: "row", gap: 10, alignItems: "flex-start", flexShrink: 0 },
    marker: { width: 20, fontSize: fontSizes.body, color: c.jade, lineHeight: 20 },
    stageBody: { flex: 1 },
    stageLabel: { fontSize: fontSizes.body, lineHeight: 20, color: c.ink },
    note: { fontSize: fontSizes.label, color: c.muted, lineHeight: 18 },
  });
