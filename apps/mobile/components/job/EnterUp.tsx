import { DURATION, easeOutStrong } from "@/lib/motion/easing";
import { useReducedMotion } from "@/lib/motion/useReducedMotion";
import { useEffect, type ReactNode } from "react";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withTiming,
} from "react-native-reanimated";

type Props = {
  children: ReactNode;
  delayMs?: number;
  style?: object;
};

/** Enter: opacity + 12px rise, strong ease-out (emil). Reduced-motion = instant. */
export function EnterUp({ children, delayMs = 0, style }: Props) {
  const reduceMotion = useReducedMotion();
  const progress = useSharedValue(0);

  useEffect(() => {
    // Reduced motion keeps the fade (no movement) — opacity isn't vestibular.
    progress.value = 0;
    progress.value = withDelay(
      delayMs,
      withTiming(1, { duration: DURATION.enter, easing: easeOutStrong }),
    );
  }, [delayMs, progress, reduceMotion]);

  const animStyle = useAnimatedStyle(() => ({
    opacity: progress.value,
    transform: [{ translateY: reduceMotion ? 0 : (1 - progress.value) * 12 }],
  }));

  return <Animated.View style={[style, animStyle]}>{children}</Animated.View>;
}
