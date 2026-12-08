import { SPRING_PRESS } from "@/lib/motion/easing";
import { useReducedMotion } from "@/lib/motion/useReducedMotion";
import { useEffect, type ReactNode } from "react";
import { StyleSheet, View } from "react-native";
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from "react-native-reanimated";

/**
 * Icon morph: cross-fades `off` → `on` with a quarter turn and scale swap, on a spring
 * so a quick double-tap reverses mid-flight. Reduced motion: plain swap.
 */
export function MorphIcon({ on, offIcon, onIcon }: { on: boolean; offIcon: ReactNode; onIcon: ReactNode }) {
  const reduceMotion = useReducedMotion();
  const p = useSharedValue(on ? 1 : 0);

  useEffect(() => {
    p.value = reduceMotion ? (on ? 1 : 0) : withSpring(on ? 1 : 0, SPRING_PRESS);
  }, [on, reduceMotion, p]);

  const offStyle = useAnimatedStyle(() => ({
    opacity: 1 - p.value,
    transform: [{ scale: 1 - 0.5 * p.value }, { rotate: `${p.value * 90}deg` }],
  }));
  const onStyle = useAnimatedStyle(() => ({
    opacity: p.value,
    transform: [{ scale: 0.5 + 0.5 * p.value }, { rotate: `${(p.value - 1) * 90}deg` }],
  }));

  return (
    <View>
      <Animated.View style={offStyle}>{offIcon}</Animated.View>
      <Animated.View style={[StyleSheet.absoluteFill, styles.center, onStyle]}>{onIcon}</Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({ center: { alignItems: "center", justifyContent: "center" } });
