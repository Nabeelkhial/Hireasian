import { LogoMark } from "@/components/brand/LogoMark";
import { easeOutStrong } from "@/lib/motion/easing";
import { useReducedMotion } from "@/lib/motion/useReducedMotion";
import { useThemeColors, type ThemeColors } from "@/lib/theme/colors";
import { fontSize } from "@hireasian/tokens";
import { useEffect, useMemo } from "react";
import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from "react-native";
import Animated, {
  Easing,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from "react-native-reanimated";

type Variant = "splash" | "screen" | "inline";

type Props = {
  /** splash = cold start; screen = full-area in-app; inline = row/list */
  variant?: Variant;
  label?: string;
  style?: StyleProp<ViewStyle>;
};

/**
 * HireAsian branded loader — purpose: state indication + perceived speed.
 * Signature: stacked job cards (product metaphor) + jade ring + mark.
 * Reduced motion: static mark + label, no loops.
 */
export function BrandLoader({
  variant = "screen",
  label = "Loading…",
  style,
}: Props) {
  const reduceMotion = useReducedMotion();
  const colors = useThemeColors();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const isSplash = variant === "splash";
  const isInline = variant === "inline";

  const enter = useSharedValue(reduceMotion ? 1 : 0);
  const spin = useSharedValue(0);
  const breath = useSharedValue(1);
  const deck = useSharedValue(0);

  useEffect(() => {
    if (reduceMotion) {
      enter.value = 1;
      spin.value = 0;
      breath.value = 1;
      deck.value = 0;
      return;
    }
    enter.value = withTiming(1, { duration: 420, easing: easeOutStrong });
    // Fast ring — perceived performance (emil-design-eng).
    spin.value = withRepeat(
      withTiming(1, { duration: 720, easing: Easing.linear }),
      -1,
      false,
    );
    breath.value = withRepeat(
      withSequence(
        withTiming(1.04, { duration: 700, easing: easeOutStrong }),
        withTiming(1, { duration: 700, easing: easeOutStrong }),
      ),
      -1,
      false,
    );
    if (!isInline) {
      deck.value = withDelay(
        80,
        withRepeat(
          withSequence(
            withTiming(1, { duration: 1100, easing: Easing.inOut(Easing.quad) }),
            withTiming(0, { duration: 1100, easing: Easing.inOut(Easing.quad) }),
          ),
          -1,
          false,
        ),
      );
    }
  }, [breath, deck, enter, isInline, reduceMotion, spin]);

  const rootStyle = useAnimatedStyle(() => ({
    opacity: enter.value,
    transform: [
      { translateY: interpolate(enter.value, [0, 1], [10, 0]) },
      { scale: interpolate(enter.value, [0, 1], [0.96, 1]) },
    ],
  }));

  const markStyle = useAnimatedStyle(() => ({
    transform: [{ scale: breath.value }],
  }));

  const ringStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${spin.value * 360}deg` }],
  }));

  const cardA = useAnimatedStyle(() => ({
    transform: [
      { translateY: interpolate(deck.value, [0, 1], [0, -6]) },
      { rotate: `${interpolate(deck.value, [0, 1], [-6, -10])}deg` },
      { scale: interpolate(deck.value, [0, 1], [0.92, 0.9]) },
    ],
  }));
  const cardB = useAnimatedStyle(() => ({
    transform: [
      { translateY: interpolate(deck.value, [0, 1], [0, -3]) },
      { rotate: `${interpolate(deck.value, [0, 1], [4, 8])}deg` },
      { scale: interpolate(deck.value, [0, 1], [0.96, 0.94]) },
    ],
  }));
  const cardC = useAnimatedStyle(() => ({
    transform: [
      { translateY: interpolate(deck.value, [0, 1], [0, 2]) },
      { rotate: `${interpolate(deck.value, [0, 1], [-1, 1])}deg` },
    ],
  }));

  const markSize = isSplash ? 56 : isInline ? 28 : 40;
  const ringSize = isSplash ? 88 : isInline ? 40 : 64;

  return (
    <Animated.View
      accessibilityRole="progressbar"
      accessibilityLabel={label}
      style={[
        isSplash || !isInline ? styles.screen : styles.inline,
        isSplash && styles.splashPad,
        style,
        rootStyle,
      ]}
    >
      {!isInline ? (
        <View style={styles.deckWrap} pointerEvents="none">
          <Animated.View style={[styles.deckCard, styles.deckBack, cardA]} />
          <Animated.View style={[styles.deckCard, styles.deckMid, cardB]} />
          <Animated.View style={[styles.deckCard, styles.deckFront, cardC]}>
            <View style={styles.deckBone} />
            <View style={[styles.deckBone, { width: "70%" }]} />
            <View style={[styles.deckBone, { width: "48%", height: 8 }]} />
          </Animated.View>
        </View>
      ) : null}

      <View style={[styles.markCluster, { width: ringSize, height: ringSize }]}>
        <Animated.View
          style={[
            styles.ring,
            {
              width: ringSize,
              height: ringSize,
              borderRadius: ringSize / 2,
            },
            ringStyle,
          ]}
        />
        <Animated.View style={[styles.markCenter, markStyle]}>
          <LogoMark size={markSize} />
        </Animated.View>
      </View>

      {isSplash ? (
        <Text
          style={[styles.wordmark, styles.wordmarkSplash]}
          accessibilityRole="header"
        >
          HireAsian
        </Text>
      ) : null}

      {label.trim() ? (
        <Text
          style={[
            styles.label,
            isInline && styles.labelInline,
            isSplash && styles.labelSplash,
          ]}
        >
          {label}
        </Text>
      ) : null}

      {isSplash ? (
        <Text style={[styles.tag, styles.labelSplash]}>Matches you can explain</Text>
      ) : null}
    </Animated.View>
  );
}

function makeStyles(colors: ThemeColors) {
  return StyleSheet.create({
  splashPad: {
    flex: 1,
    backgroundColor: colors.paper,
  },
  screen: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 16,
    paddingHorizontal: 24,
    backgroundColor: colors.paper,
  },
  inline: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 12,
    paddingVertical: 20,
  },
  deckWrap: {
    width: 168,
    height: 120,
    marginBottom: 8,
    alignItems: "center",
    justifyContent: "center",
  },
  deckCard: {
    position: "absolute",
    width: 148,
    height: 96,
    borderRadius: 18,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
    padding: 14,
    gap: 8,
  },
  deckBack: { backgroundColor: colors.divider },
  deckMid: { backgroundColor: colors["tint-green"] },
  deckFront: {
    shadowColor: colors.ink,
    shadowOpacity: 0.08,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 },
    elevation: 3,
  },
  deckBone: {
    height: 10,
    width: "88%",
    borderRadius: 6,
    backgroundColor: colors.divider,
  },
  markCluster: {
    alignItems: "center",
    justifyContent: "center",
  },
  ring: {
    position: "absolute",
    borderWidth: 2.5,
    borderColor: colors.line,
    borderTopColor: colors.jade,
    borderRightColor: colors["jade-bright"],
  },
  markCenter: {
    alignItems: "center",
    justifyContent: "center",
  },
  wordmark: {
    fontFamily: "SpaceGrotesk_700Bold",
    fontSize: 28,
    fontWeight: "700",
    color: colors.ink,
    letterSpacing: -0.6,
    marginTop: 4,
  },
  /** Cold start may run before expo-font resolves — avoid missing glyph flash. */
  wordmarkSplash: {
    fontFamily: undefined,
  },
  label: {
    fontFamily: "Inter_500Medium",
    fontSize: parseInt(fontSize.body, 10),
    color: colors.muted,
    textAlign: "center",
  },
  labelSplash: {
    fontFamily: undefined,
  },
  labelInline: {
    fontSize: 14,
    textAlign: "left",
  },
  tag: {
    fontFamily: "Inter_400Regular",
    fontSize: 13,
    color: colors.muted,
    marginTop: -4,
  },
});
}
