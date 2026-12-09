import { DURATION } from "@/lib/motion/easing";
import { useReducedMotion } from "@/lib/motion/useReducedMotion";
import { useThemeColors } from "@/lib/theme/colors";
import { useEffect } from "react";
import { StyleSheet, Text, View } from "react-native";
import Animated, {
  useAnimatedProps,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import Svg, { Circle } from "react-native-svg";
import { fontSizes } from "@/lib/theme/type";

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

type Props = {
  score: number;
  size?: number;
  strokeWidth?: number;
  caption?: string;
  /** Render on a dark surface (hero cards). */
  onDark?: boolean;
};

/** Resume / readiness ring — SVG stroke sweep; reduced-motion jumps to final. */
export function ScoreRing({
  score,
  size = 96,
  strokeWidth = 8,
  caption = "Resume score",
  onDark = false,
}: Props) {
  const theme = useThemeColors();
  const reduced = useReducedMotion();
  const clamped = Math.max(0, Math.min(100, Math.round(score)));
  const r = (size - strokeWidth) / 2;
  const c = 2 * Math.PI * r;
  const progress = useSharedValue(reduced ? clamped / 100 : 0);

  useEffect(() => {
    progress.value = reduced
      ? clamped / 100
      : withTiming(clamped / 100, { duration: DURATION.scoreSweep });
  }, [clamped, progress, reduced]);

  const animatedProps = useAnimatedProps(() => ({
    strokeDashoffset: c * (1 - progress.value),
  }));

  return (
    <View
      testID="score-ring"
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 0, max: 100, now: clamped }}
      accessibilityLabel={caption || "Fit score"}
      style={{ width: size, height: size }}
    >
      <Svg width={size} height={size}>
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke={onDark ? "rgba(255,255,255,0.14)" : theme.line}
          strokeWidth={strokeWidth}
          fill="none"
        />
        <AnimatedCircle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke={onDark ? "#3FBF93" : theme.jade}
          strokeWidth={strokeWidth}
          fill="none"
          strokeLinecap="round"
          strokeDasharray={`${c} ${c}`}
          animatedProps={animatedProps}
          // Prefer SVG transform — `origin`/`rotation` become invalid
          // kebab-case DOM props on react-native-svg web.
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      </Svg>
      <View style={styles.center} pointerEvents="none">
        <Text style={[styles.score, size < 64 && { fontSize: 17 }, { color: onDark ? "#FFFFFF" : theme.ink }]}>{clamped}</Text>
{caption ? (
                  <Text style={[styles.caption, { color: onDark ? "rgba(255,255,255,0.6)" : theme.muted }]}>{caption}</Text>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  center: {
    ...StyleSheet.absoluteFill,
    alignItems: "center",
    justifyContent: "center",
    paddingTop: 4,
  },
  score: {
    fontFamily: "SpaceGrotesk_600SemiBold",
    fontSize: fontSizes.title,
    fontVariant: ["tabular-nums"],
    fontWeight: "600",
  },
  caption: {
    fontSize: fontSizes.label,
    marginTop: 2,
  },
});
