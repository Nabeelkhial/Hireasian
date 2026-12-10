import { useReducedMotion } from "@/lib/motion/useReducedMotion";
import { useState, type ReactNode } from "react";
import { Pressable, type PressableProps, type StyleProp, type ViewStyle } from "react-native";
import Animated, { cubicBezier } from "react-native-reanimated";

const EASE_OUT = cubicBezier(0.23, 1, 0.32, 1);

type Props = Omit<PressableProps, "style"> & {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  /** Pressed scale; default 0.97 (emil-design-eng) */
  pressedScale?: number;
  /** Style for the touch target itself (e.g. flex: 1 in a row). `style` styles the scaled view. */
  pressableStyle?: StyleProp<ViewStyle>;
};

/**
 * Press feedback: scale 0.97 over 120ms strong ease-out, as a Reanimated CSS transition
 * (interruptible — releasing mid-press retargets from the current value). None under reduced motion.
 */
export function PressScale({
  children,
  style,
  pressedScale = 0.97,
  pressableStyle,
  onPressIn,
  onPressOut,
  ...rest
}: Props) {
  const reduceMotion = useReducedMotion();
  const [pressed, setPressed] = useState(false);

  return (
    <Pressable
      accessibilityRole="button"
      hitSlop={8}
      pressRetentionOffset={16}
      style={pressableStyle}
      {...rest}
      onPressIn={(e) => {
        setPressed(true);
        onPressIn?.(e);
      }}
      onPressOut={(e) => {
        setPressed(false);
        onPressOut?.(e);
      }}
    >
      <Animated.View
        style={[
          style,
          {
            transform: [{ scale: pressed && !reduceMotion ? pressedScale : 1 }],
            transitionProperty: "transform",
            transitionDuration: 120,
            transitionTimingFunction: EASE_OUT,
          },
        ]}
      >
        {children}
      </Animated.View>
    </Pressable>
  );
}
