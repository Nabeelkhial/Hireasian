import { useReducedMotion } from "@/lib/motion/useReducedMotion";
import { useThemeColors } from "@/lib/theme/colors";
import { useId, type ReactNode } from "react";
import { StyleSheet, type StyleProp, type ViewStyle } from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";
import Svg, { Circle, Defs, RadialGradient, Stop } from "react-native-svg";

const D = 220;

/**
 * Mouse spotlight, touch edition: a soft radial glow follows the finger across the
 * card and fades on release. Decorative only (pointerEvents none, hidden from a11y).
 */
export function Spotlight({
  children,
  style,
  radius = 20,
}: {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  radius?: number;
}) {
  const reduceMotion = useReducedMotion();
  const theme = useThemeColors();
  const gradId = `spot${useId().replace(/:/g, "")}`;
  const x = useSharedValue(0);
  const y = useSharedValue(0);
  const o = useSharedValue(0);

  const gesture = Gesture.Manual()
    .enabled(!reduceMotion)
    .onTouchesDown((e) => {
      x.value = e.allTouches[0].x;
      y.value = e.allTouches[0].y;
      o.value = withTiming(1, { duration: 120 });
    })
    .onTouchesMove((e) => {
      x.value = e.allTouches[0].x;
      y.value = e.allTouches[0].y;
    })
    .onTouchesUp(() => {
      o.value = withTiming(0, { duration: 260 });
    })
    .onTouchesCancelled(() => {
      o.value = withTiming(0, { duration: 260 });
    });

  const glow = useAnimatedStyle(() => ({
    opacity: o.value,
    transform: [{ translateX: x.value - D / 2 }, { translateY: y.value - D / 2 }],
  }));

  return (
    <GestureDetector gesture={gesture}>
      <Animated.View style={[style, { borderRadius: radius, overflow: "hidden" }]}>
        {children}
        <Animated.View
          pointerEvents="none"
          importantForAccessibility="no-hide-descendants"
          accessibilityElementsHidden
          style={[styles.glow, glow]}
        >
          <Svg width={D} height={D}>
            <Defs>
              <RadialGradient id={gradId}>
                <Stop offset="0" stopColor={theme.jade} stopOpacity={0.22} />
                <Stop offset="1" stopColor={theme.jade} stopOpacity={0} />
              </RadialGradient>
            </Defs>
            <Circle cx={D / 2} cy={D / 2} r={D / 2} fill={`url(#${gradId})`} />
          </Svg>
        </Animated.View>
      </Animated.View>
    </GestureDetector>
  );
}

const styles = StyleSheet.create({
  glow: { position: "absolute", left: 0, top: 0, width: D, height: D },
});
