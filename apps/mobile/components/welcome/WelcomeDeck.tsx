import { useGyroParallax } from "@/hooks/useGyroParallax";
import { DURATION, easeCycle } from "@/lib/motion/easing";
import { useReducedMotion } from "@/lib/motion/useReducedMotion";
import { useThemeColors, welcomeCardShadow } from "@/lib/theme/colors";
import { colors } from "@hireasian/tokens";
import { useEffect } from "react";
import { StyleSheet, Text, View } from "react-native";
import Animated, {
  cancelAnimation,
  interpolate,
  type SharedValue,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from "react-native-reanimated";
import { fontSizes, radii } from "@/lib/theme/type";

type DemoCard = {
  initials: string;
  initialsBg: string;
  title: string;
  meta: string;
  score: number;
  plus: string;
  minus: string;
};

/** Global city / role demos — never Asia-only. */
const CARDS: [DemoCard, DemoCard] = [
  {
    initials: "SF",
    initialsBg: colors.ink,
    title: "Senior PM, Payments",
    meta: "Northstar · San Francisco · Hybrid",
    score: 94,
    plus: "7 of 9 skills match",
    minus: "Lending experience",
  },
  {
    initials: "SG",
    initialsBg: colors["on-tint-blue"],
    title: "Product Lead, Growth",
    meta: "Lumen Health · Singapore · Remote",
    score: 88,
    plus: "Remote matches",
    minus: "Healthcare preferred",
  },
];

function DemoJobCard({ card }: { card: DemoCard }) {
  const theme = useThemeColors();
  return (
    <View
      style={[
        styles.card,
        { backgroundColor: theme.surface },
        welcomeCardShadow(theme),
      ]}
    >
      <View style={[styles.logo, { backgroundColor: card.initialsBg }]}>
        <Text style={[styles.logoText, { color: theme.surface }]}>{card.initials}</Text>
      </View>
      <Text style={[styles.title, { color: theme.ink }]}>{card.title}</Text>
      <Text style={[styles.meta, { color: theme.muted }]}>{card.meta}</Text>
      <View style={[styles.fitBox, { backgroundColor: theme.paper }]}>
        <Text style={[styles.fitScore, { color: theme.jade }]}>
          {card.score}
          <Text style={[styles.fitMuted, { color: theme.muted }]}> /100 fit</Text>
        </Text>
        <Text style={[styles.fitPlus, { color: theme.jade }]}>+ {card.plus}</Text>
        <Text style={[styles.fitMinus, { color: theme["on-tint-red"] }]}>
          − {card.minus}
        </Text>
      </View>
    </View>
  );
}

function useCycleStyle(progress: SharedValue<number>, phase: number, reduceMotion: boolean) {
  return useAnimatedStyle(() => {
    if (reduceMotion) {
      const back = phase > 0;
      return {
        zIndex: back ? 1 : 2,
        opacity: 1,
        transform: [
          { translateX: 0 },
          { translateY: back ? 24 : 0 },
          { rotate: "0deg" },
          { scale: back ? 0.9 : 1 },
        ],
      };
    }
    const p = (progress.value + phase) % 1;
    const tx = interpolate(p, [0, 0.2, 0.29, 0.3, 0.31, 0.44, 0.7, 0.8, 0.81, 1], [
      0, 0, 300, 300, 0, 0, 0, 0, 0, 0,
    ]);
    const ty = interpolate(p, [0, 0.2, 0.29, 0.31, 0.44, 0.7, 0.8, 1], [
      0, 0, -30, 24, 24, 24, 0, 0,
    ]);
    const rot = interpolate(p, [0, 0.2, 0.29, 0.31, 1], [0, 0, 20, 0, 0]);
    const scale = interpolate(p, [0, 0.3, 0.31, 0.7, 0.8, 1], [1, 1, 0.9, 0.9, 1, 1]);
    const opacity = interpolate(p, [0, 0.29, 0.3, 0.31, 0.44, 1], [1, 1, 0, 0, 1, 1]);
    const z = p >= 0.31 && p < 0.81 ? 1 : 2;
    return {
      zIndex: z,
      opacity,
      transform: [
        { translateX: tx },
        { translateY: ty },
        { rotate: `${rot}deg` },
        { scale },
      ],
    };
  });
}

function useStampStyle(progress: SharedValue<number>, phase: number, reduceMotion: boolean) {
  return useAnimatedStyle(() => {
    if (reduceMotion) return { opacity: 0 };
    const p = (progress.value + phase) % 1;
    return {
      opacity: interpolate(p, [0, 0.1, 0.18, 0.3, 0.31, 1], [0, 0, 1, 1, 0, 0]),
    };
  });
}

/** Welcome stage: 3-depth parallax + card loop. Off when reduce-motion is on. */
export function WelcomeDeck() {
  const reduceMotion = useReducedMotion();
  const progress = useSharedValue(0);
  const breath = useSharedValue(0);
  const { x: gyroX, y: gyroY, sensorActive } = useGyroParallax(12);

  useEffect(() => {
    if (reduceMotion) {
      cancelAnimation(progress);
      cancelAnimation(breath);
      progress.value = 0;
      breath.value = 0;
      return;
    }
    progress.value = 0;
    progress.value = withRepeat(
      withTiming(1, {
        duration: DURATION.welcomeCycle,
        easing: easeCycle,
      }),
      -1,
      false,
    );
    // Autonomous float when gyro unavailable.
    if (!sensorActive) {
      breath.value = withRepeat(
        withTiming(1, { duration: 2800, easing: easeCycle }),
        -1,
        true,
      );
    }
    return () => {
      cancelAnimation(progress);
      cancelAnimation(breath);
    };
  }, [breath, progress, reduceMotion, sensorActive]);

  const cardAStyle = useCycleStyle(progress, 0, reduceMotion);
  const cardBStyle = useCycleStyle(progress, 0.333, reduceMotion);
  const stampAStyle = useStampStyle(progress, 0, reduceMotion);
  const stampBStyle = useStampStyle(progress, 0.333, reduceMotion);

  const meshStyle = useAnimatedStyle(() => {
    const bx = sensorActive ? gyroX.value * 0.35 : breath.value * 4;
    const by = sensorActive ? gyroY.value * 0.35 : breath.value * 3;
    return { transform: [{ translateX: bx }, { translateY: by }] };
  });

  const midStyle = useAnimatedStyle(() => {
    const bx = sensorActive ? gyroX.value * 0.7 : breath.value * 6;
    const by = sensorActive ? gyroY.value * 0.7 : breath.value * 5;
    return { transform: [{ translateX: bx }, { translateY: by }] };
  });

  const foreStyle = useAnimatedStyle(() => {
    const bx = sensorActive ? gyroX.value : breath.value * 8;
    const by = sensorActive ? gyroY.value : breath.value * 6;
    return { transform: [{ translateX: bx }, { translateY: by }] };
  });

  return (
    <View style={styles.stage} accessibilityLabel="Example global job cards">
      <Animated.View style={[styles.meshLayer, meshStyle]} pointerEvents="none">
        <View style={styles.ringOuter} />
        <View style={styles.ringInner} />
      </Animated.View>

      <Animated.View style={[styles.midLayer, midStyle]} pointerEvents="none">
        <View style={styles.stackShadow} />
        <View style={styles.cityChip}>
          <Text style={styles.cityChipText}>London · Dubai · Berlin · Remote</Text>
        </View>
      </Animated.View>

      <Animated.View style={[styles.cardWrap, cardAStyle, foreStyle]}>
        <DemoJobCard card={CARDS[0]} />
        <Animated.View pointerEvents="none" style={[styles.stampOverlay, stampAStyle]}>
          <View style={styles.stamp}>
            <Text style={styles.stampText}>INTERESTED</Text>
          </View>
        </Animated.View>
      </Animated.View>

      <Animated.View style={[styles.cardWrap, cardBStyle, foreStyle]}>
        <DemoJobCard card={CARDS[1]} />
        <Animated.View pointerEvents="none" style={[styles.stampOverlay, stampBStyle]}>
          <View style={styles.stamp}>
            <Text style={styles.stampText}>INTERESTED</Text>
          </View>
        </Animated.View>
      </Animated.View>

      <View style={styles.hintPill}>
        <Text style={styles.hintText}>Swipe right on jobs that fit →</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  stage: {
    marginTop: 16,
    height: 330,
    borderRadius: radii.panel,
    backgroundColor: colors.jade,
    overflow: "hidden",
    alignItems: "center",
  },
  meshLayer: {
    ...StyleSheet.absoluteFill,
    alignItems: "center",
  },
  midLayer: {
    ...StyleSheet.absoluteFill,
    alignItems: "center",
  },
  ringOuter: {
    position: "absolute",
    top: 140 - 260,
    width: 520,
    height: 520,
    borderRadius: radii.tag,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.10)",
  },
  ringInner: {
    position: "absolute",
    top: 140 - 180,
    width: 360,
    height: 360,
    borderRadius: radii.tag,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.14)",
  },
  stackShadow: {
    position: "absolute",
    top: 66,
    width: 224,
    height: 232,
    borderRadius: radii.card,
    backgroundColor: colors["jade-dark"],
    transform: [{ translateY: 44 }, { scale: 0.8 }],
  },
  cityChip: {
    position: "absolute",
    top: 12,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: radii.tag,
    backgroundColor: "rgba(0,0,0,0.22)",
  },
  cityChipText: {
    color: colors.surface,
    fontSize: fontSizes.label,
    fontWeight: "600",
    letterSpacing: 0.2,
  },
  cardWrap: {
    position: "absolute",
    top: 36,
    width: 224,
    height: 232,
  },
  card: {
    flex: 1,
    borderRadius: radii.card,
    padding: 16,
    gap: 6,
  },
  stampOverlay: {
    ...StyleSheet.absoluteFill,
  },
  stamp: {
    position: "absolute",
    top: 16,
    right: 16,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: radii.sm,
    borderWidth: 2,
    borderColor: colors.jade,
  },
  stampText: {
    color: colors.jade,
    fontSize: fontSizes.label,
    fontWeight: "700",
    letterSpacing: 0.6,
  },
  logo: {
    width: 32,
    height: 32,
    borderRadius: radii.sm,
    alignItems: "center",
    justifyContent: "center",
  },
  logoText: { color: colors.surface, fontWeight: "700", fontSize: fontSizes.label },
  title: {
    fontFamily: "SpaceGrotesk_600SemiBold",
    fontSize: fontSizes.lead,
    fontWeight: "600",
    color: colors.ink,
    lineHeight: 20,
  },
  meta: { fontSize: fontSizes.label, color: colors.muted },
  fitBox: {
    marginTop: "auto",
    padding: 10,
    borderRadius: radii.button,
    backgroundColor: colors.paper,
    gap: 3,
  },
  fitScore: {
    fontFamily: "SpaceGrotesk_700Bold",
    fontSize: fontSizes.heading,
    fontWeight: "700",
    color: colors.jade,
    fontVariant: ["tabular-nums"],
  },
  fitMuted: {
    fontFamily: "Inter_400Regular",
    fontSize: fontSizes.label,
    color: colors.muted,
    fontWeight: "400",
  },
  fitPlus: { fontSize: fontSizes.label, color: colors.jade, fontWeight: "700" },
  fitMinus: { fontSize: fontSizes.label, color: colors["on-tint-red"], fontWeight: "600" },
  hintPill: {
    position: "absolute",
    bottom: 18,
    zIndex: 5,
    height: 30,
    paddingHorizontal: 14,
    borderRadius: radii.tag,
    backgroundColor: "rgba(0,0,0,0.24)",
    justifyContent: "center",
  },
  hintText: {
    color: colors.surface,
    fontSize: fontSizes.small,
    fontWeight: "600",
  },
});
