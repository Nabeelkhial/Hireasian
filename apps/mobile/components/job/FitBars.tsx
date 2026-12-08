import type { FitFactor } from "@/lib/jobs/fitPreview";
import { DURATION, easeStandard } from "@/lib/motion/easing";
import { useReducedMotion } from "@/lib/motion/useReducedMotion";
import { useEffect, useMemo } from "react";
import { StyleSheet, Text, View } from "react-native";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withTiming,
} from "react-native-reanimated";
import { useThemeColors, type ThemeColors } from "@/lib/theme/colors";
import { fontSizes, radii } from "@/lib/theme/type";

function FactorRow({
  factor,
  index,
  reduceMotion,
}: {
  factor: FitFactor;
  index: number;
  reduceMotion: boolean;
}) {
  const colors = useThemeColors();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const progress = useSharedValue(reduceMotion ? factor.pct / 100 : 0);

  useEffect(() => {
    if (reduceMotion) {
      progress.value = factor.pct / 100;
      return;
    }
    progress.value = 0;
    progress.value = withDelay(
      200 + index * 80,
      withTiming(factor.pct / 100, {
        duration: DURATION.barFill,
        easing: easeStandard,
      }),
    );
  }, [factor.pct, index, progress, reduceMotion]);

  const barStyle = useAnimatedStyle(() => ({
    width: `${Math.round(progress.value * 100)}%`,
  }));

  return (
    <View style={styles.row}>
      <View style={styles.rowHead}>
        <Text style={styles.label}>{factor.label}</Text>
        <Text style={styles.note}>{factor.note}</Text>
      </View>
      <View style={styles.track}>
        <Animated.View
          style={[styles.fill, { backgroundColor: factor.color }, barStyle]}
        />
      </View>
    </View>
  );
}

export function FitBars({ factors }: { factors: FitFactor[] }) {
  const colors = useThemeColors();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const reduceMotion = useReducedMotion();
  return (
    <View style={styles.wrap}>
      {factors.map((f, i) => (
        <FactorRow key={f.label} factor={f} index={i} reduceMotion={reduceMotion} />
      ))}
    </View>
  );
}

const makeStyles = (colors: ThemeColors) =>
  StyleSheet.create({
  wrap: { gap: 16 },
  row: { gap: 6 },
  rowHead: { flexDirection: "row", justifyContent: "space-between" },
  label: { fontSize: fontSizes.body, color: colors.ink },
  note: { fontSize: fontSizes.body, fontWeight: "600", color: colors.ink },
  track: {
    height: 6,
    borderRadius: radii.tag,
    backgroundColor: colors.divider,
    overflow: "hidden",
  },
  fill: {
    height: "100%",
    borderRadius: radii.sm,
  },
});
