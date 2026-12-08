import { DURATION, easeOutStrong } from "@/lib/motion/easing";
import { useReducedMotion } from "@/lib/motion/useReducedMotion";
import { colors } from "@hireasian/tokens";
import { useEffect } from "react";
import { StyleSheet, View } from "react-native";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { radii } from "@/lib/theme/type";

type Props = {
  stepNo: number;
  totalSteps?: number;
};

/** Single progress track — Duolingo-style, one motion, not five stubs. */
export function OnboardingProgress({ stepNo, totalSteps = 4 }: Props) {
  const reduceMotion = useReducedMotion();
  const target = Math.min(1, Math.max(0.06, stepNo / totalSteps));
  const progress = useSharedValue(target);

  useEffect(() => {
    if (reduceMotion) {
      progress.value = target;
      return;
    }
    progress.value = withTiming(target, {
      duration: DURATION.barFill,
      easing: easeOutStrong,
    });
  }, [progress, reduceMotion, target]);

  const fillStyle = useAnimatedStyle(() => ({
    width: `${Math.round(progress.value * 100)}%`,
  }));

  return (
    <View
      accessibilityRole="progressbar"
      accessibilityLabel="Onboarding progress"
      accessibilityValue={{ min: 0, max: totalSteps, now: stepNo }}
      style={styles.track}
    >
      <Animated.View style={[styles.fill, fillStyle]} />
    </View>
  );
}

const styles = StyleSheet.create({
  track: {
    height: 6,
    marginHorizontal: 24,
    marginBottom: 8,
    borderRadius: radii.tag,
    backgroundColor: colors.divider,
    overflow: "hidden",
  },
  fill: {
    height: "100%",
    borderRadius: radii.tag,
    backgroundColor: colors.jade,
  },
});
