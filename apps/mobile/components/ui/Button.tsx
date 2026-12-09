import { PressScale } from "@/components/motion/PressScale";
import { useReducedMotion } from "@/lib/motion/useReducedMotion";
import { useThemeColors } from "@/lib/theme/colors";
import { useEffect } from "react";
import { StyleSheet, Text, View, type PressableProps } from "react-native";
import Animated, { useAnimatedStyle, useSharedValue, withDelay, withRepeat, withSequence, withTiming } from "react-native-reanimated";
import { Icon, type IconName } from "./Icon";

// C1. "jade" is the old name for primary; kept so existing screens don't churn.
type Variant = "primary" | "jade" | "dark" | "secondary" | "ghost" | "destructive";
type Size = "lg" | "md" | "sm";

const SIZES: Record<Size, { h: number; r: number; font: number }> = {
  lg: { h: 56, r: 28, font: 17 },
  md: { h: 48, r: 24, font: 16 },
  sm: { h: 36, r: 18, font: 14 },
};

type Props = Omit<PressableProps, "style"> & {
  label: string;
  variant?: Variant;
  size?: Size;
  icon?: IconName;
  loading?: boolean;
};

/** One of three dots: opacity 1 -> 0.3 -> 1 over 600ms, staggered 120ms. Static under reduced motion. */
function Dot({ i, color }: { i: number; color: string }) {
  const reduceMotion = useReducedMotion();
  const o = useSharedValue(1);
  useEffect(() => {
    if (reduceMotion) return;
    o.set(withDelay(i * 120, withRepeat(withSequence(withTiming(0.3, { duration: 300 }), withTiming(1, { duration: 300 })), -1)));
  }, [o, i, reduceMotion]);
  const s = useAnimatedStyle(() => ({ opacity: o.get() }));
  return <Animated.View style={[styles.dot, { backgroundColor: color }, s]} />;
}

export function Button({ label, variant = "primary", size = "lg", icon, loading = false, disabled, ...rest }: Props) {
  const theme = useThemeColors();
  const off = Boolean(disabled || loading);
  const { h, r, font } = SIZES[size];
  const palette: Record<Variant, { bg: string; fg: string; border: string }> = {
    primary: { bg: theme.jade, fg: theme.surface, border: "transparent" },
    jade: { bg: theme.jade, fg: theme.surface, border: "transparent" },
    dark: { bg: theme.ink, fg: theme.paper, border: "transparent" },
    secondary: { bg: theme.surface, fg: theme.ink, border: theme.line },
    ghost: { bg: "transparent", fg: theme.jade, border: "transparent" },
    destructive: { bg: "transparent", fg: theme.danger, border: "transparent" },
  };
  const p = palette[variant];
  const flat = variant === "ghost" || variant === "destructive";
  const bg = disabled && !flat ? theme.divider : p.bg;
  const fg = disabled ? theme.muted : p.fg;

  return (
    <PressScale
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: off, busy: loading }}
      disabled={off}
      style={[styles.base, { minHeight: h, borderRadius: r, backgroundColor: bg, borderColor: p.border }]}
      {...rest}
    >
      {/* Label stays laid out while loading so the width never jumps. */}
      <View style={[styles.row, loading && styles.hidden]}>
        {icon ? <Icon name={icon} size={20} color={fg} /> : null}
        <Text style={[styles.label, { color: fg, fontSize: font }]}>{label}</Text>
      </View>
      {loading ? (
        <View style={styles.dots} importantForAccessibility="no">
          {[0, 1, 2].map((i) => (
            <Dot key={i} i={i} color={fg} />
          ))}
        </View>
      ) : null}
    </PressScale>
  );
}

const styles = StyleSheet.create({
  base: { borderWidth: 1, alignItems: "center", justifyContent: "center", paddingHorizontal: 16 },
  row: { flexDirection: "row", alignItems: "center", gap: 8 },
  hidden: { opacity: 0 },
  label: { fontFamily: "Inter_600SemiBold", fontWeight: "600" },
  dots: { position: "absolute", top: 0, right: 0, bottom: 0, left: 0, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6 },
  dot: { width: 6, height: 6, borderRadius: 3 },
});
