import { easeInOutStrong } from "@/lib/motion/easing";
import { useReducedMotion } from "@/lib/motion/useReducedMotion";
import { useThemeColors, type ThemeColors } from "@/lib/theme/colors";
import { hapticLight } from "@/lib/haptics";
import { useEffect, useMemo, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { fontSizes, radii } from "@/lib/theme/type";

export type SegmentOption<K extends string> = {
  key: K;
  label: string;
  accessibilityLabel?: string;
};

type Props<K extends string> = {
  options: readonly SegmentOption<K>[];
  value: K;
  onChange: (key: K) => void;
  accessibilityLabel: string;
};

const PAD = 4;

/**
 * Pill segmented control with a sliding indicator (spring.snappy).
 * Every segment is a real radio button, so it works without a gesture.
 * Reduced motion: indicator jumps, no spring.
 */
export function SegmentedControl<K extends string>({
  options,
  value,
  onChange,
  accessibilityLabel,
}: Props<K>) {
  const theme = useThemeColors();
  const styles = useMemo(() => makeStyles(theme), [theme]);
  const reduceMotion = useReducedMotion();
  const [width, setWidth] = useState(0);
  const index = Math.max(
    0,
    options.findIndex((o) => o.key === value),
  );
  const segW = width > 0 ? (width - PAD * 2) / options.length : 0;
  const x = useSharedValue(0);

  useEffect(() => {
    const target = index * segW;
    if (reduceMotion || width === 0) {
      x.value = target;
      return;
    }
    // Indicator slides between known points: ease-in-out timing, not a spring.
    x.value = withTiming(target, { duration: 250, easing: easeInOutStrong });
  }, [index, reduceMotion, segW, width, x]);

  const indicatorStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: x.value }],
  }));

  return (
    <View
      style={styles.track}
      accessibilityRole="radiogroup"
      accessibilityLabel={accessibilityLabel}
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
    >
      {segW > 0 ? (
        <Animated.View
          pointerEvents="none"
          style={[styles.indicator, { width: segW }, indicatorStyle]}
        />
      ) : null}
      {options.map((opt) => {
        const selected = opt.key === value;
        return (
          <Pressable
            key={opt.key}
            hitSlop={{ top: 4, bottom: 4 }}
            accessibilityRole="radio"
            accessibilityLabel={opt.accessibilityLabel ?? opt.label}
            accessibilityState={{ selected }}
            onPress={() => {
              if (selected) return;
              hapticLight();
              onChange(opt.key);
            }}
            style={styles.segment}
          >
            <Text
              style={[styles.label, selected && styles.labelOn]}
              numberOfLines={1}
            >
              {opt.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

function makeStyles(theme: ThemeColors) {
  return StyleSheet.create({
    track: {
      flexDirection: "row",
      padding: PAD,
      borderRadius: 12,
      backgroundColor: theme.divider,
      flexShrink: 0,
    },
    indicator: {
      position: "absolute",
      top: PAD,
      bottom: PAD,
      left: PAD,
      borderRadius: radii.sm,
      backgroundColor: theme.surfaceElevated,
      shadowColor: "#000000",
      shadowOpacity: 0.08,
      shadowRadius: 3,
      shadowOffset: { width: 0, height: 1 },
      elevation: 2,
    },
    segment: {
      flex: 1,
      minHeight: 36,
      borderRadius: radii.sm,
      alignItems: "center",
      justifyContent: "center",
      paddingHorizontal: 8,
    },
    label: { fontSize: fontSizes.small, fontWeight: "600", color: theme.muted },
    labelOn: { color: theme.ink },
  });
}
