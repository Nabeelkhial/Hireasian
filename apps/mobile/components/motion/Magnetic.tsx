import { SPRING_SNAP } from "@/lib/motion/easing";
import { useReducedMotion } from "@/lib/motion/useReducedMotion";
import { type ReactNode } from "react";
import { type StyleProp, type ViewStyle } from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from "react-native-reanimated";

/**
 * Magnetic button, touch edition: while a finger is down, the child leans toward it
 * (capped at `max` px) and springs home on release. A Manual gesture never activates,
 * so the child Pressable still gets its press.
 */
export function Magnetic({
  children,
  style,
  strength = 0.35,
  max = 12,
}: {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  strength?: number;
  max?: number;
}) {
  const reduceMotion = useReducedMotion();
  const w = useSharedValue(0);
  const h = useSharedValue(0);
  const tx = useSharedValue(0);
  const ty = useSharedValue(0);

  const home = () => {
    "worklet";
    tx.value = withSpring(0, SPRING_SNAP);
    ty.value = withSpring(0, SPRING_SNAP);
  };
  const pull = (x: number, y: number) => {
    "worklet";
    const clamp = (v: number) => Math.max(-max, Math.min(max, v));
    tx.value = withSpring(clamp((x - w.value / 2) * strength), SPRING_SNAP);
    ty.value = withSpring(clamp((y - h.value / 2) * strength), SPRING_SNAP);
  };

  const gesture = Gesture.Manual()
    .enabled(!reduceMotion)
    .onTouchesDown((e) => pull(e.allTouches[0].x, e.allTouches[0].y))
    .onTouchesMove((e) => pull(e.allTouches[0].x, e.allTouches[0].y))
    .onTouchesUp(home)
    .onTouchesCancelled(home);

  const anim = useAnimatedStyle(() => ({
    transform: [{ translateX: tx.value }, { translateY: ty.value }],
  }));

  return (
    <GestureDetector gesture={gesture}>
      <Animated.View
        style={[style, anim]}
        onLayout={(e) => {
          w.value = e.nativeEvent.layout.width;
          h.value = e.nativeEvent.layout.height;
        }}
      >
        {children}
      </Animated.View>
    </GestureDetector>
  );
}
