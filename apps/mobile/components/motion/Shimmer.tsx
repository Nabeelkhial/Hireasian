import { useReducedMotion } from "@/lib/motion/useReducedMotion";
import { colors } from "@hireasian/tokens";
import { useEffect, type ReactNode } from "react";
import { StyleSheet, type StyleProp, type ViewStyle } from "react-native";
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from "react-native-reanimated";
import { radii } from "@/lib/theme/type";

type Props = {
  style?: StyleProp<ViewStyle>;
  children?: ReactNode;
};

/**
 * Soft opacity pulse for skeleton bones. Transform/opacity only.
 * Reduced motion → static divider tone.
 */
export function Shimmer({ style, children }: Props) {
  const reduceMotion = useReducedMotion();
  const pulse = useSharedValue(1);

  useEffect(() => {
    if (reduceMotion) {
      pulse.value = 1;
      return;
    }
    pulse.value = withRepeat(
      withTiming(0.45, {
        duration: 900,
        easing: Easing.inOut(Easing.quad),
      }),
      -1,
      true,
    );
  }, [pulse, reduceMotion]);

  const anim = useAnimatedStyle(() => ({
    opacity: pulse.value,
  }));

  return (
    <Animated.View style={[styles.bone, style, anim]}>{children}</Animated.View>
  );
}

export function ShimmerLine({
  width = "100%",
  height = 12,
  style,
}: {
  width?: number | `${number}%`;
  height?: number;
  style?: StyleProp<ViewStyle>;
}) {
  return <Shimmer style={[{ width, height, borderRadius: radii.sm }, style]} />;
}

const styles = StyleSheet.create({
  bone: {
    backgroundColor: colors.divider,
  },
});
