import type { FitFactor } from "@/lib/jobs/fitPreview";
import { DURATION, easeStandard } from "@/lib/motion/easing";
import { useReducedMotion } from "@/lib/motion/useReducedMotion";
import { colors } from "@hireasian/tokens";
import { useEffect } from "react";
import { StyleSheet, Text, View } from "react-native";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withTiming,
} from "react-native-reanimated";

function FactorRow({
  factor,
  index,
  reduceMotion,
}: {
  factor: FitFactor;
  index: number;
  reduceMotion: boolean;
}) {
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
  const reduceMotion = useReducedMotion();
  return (
    <View style={styles.wrap}>
      {factors.map((f, i) => (
        <FactorRow key={f.label} factor={f} index={i} reduceMotion={reduceMotion} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 16 },
  row: { gap: 6 },
  rowHead: { flexDirection: "row", justifyContent: "space-between" },
  label: { fontSize: 14, color: colors.ink },
  note: { fontSize: 14, fontWeight: "600", color: colors.ink },
  track: {
    height: 6,
    borderRadius: 3,
    backgroundColor: colors.divider,
    overflow: "hidden",
  },
  fill: {
    height: "100%",
    borderRadius: 3,
  },
});
