import { EnterUp } from "@/components/job/EnterUp";
import { Button } from "@/components/ui/Button";
import { allowQaEntitlements, storeBillingEnabled } from "@/lib/billing/honesty";
import { SPRING_SNAP } from "@/lib/motion/easing";
import { useReducedMotion } from "@/lib/motion/useReducedMotion";
import { useThemeColors, type ThemeColors } from "@/lib/theme/colors";
import { useSessionStore } from "@/stores/session";
import { space } from "@hireasian/tokens";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useMemo } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSpring,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { fontSizes, radii } from "@/lib/theme/type";

/** Animated badge + checkmark. Reduced motion renders the final state immediately. */
function SuccessCheck({ theme }: { theme: ThemeColors }) {
  const reduceMotion = useReducedMotion();
  const badge = useSharedValue(reduceMotion ? 1 : 0);
  const tick = useSharedValue(reduceMotion ? 1 : 0);

  useEffect(() => {
    if (reduceMotion) {
      badge.value = 1;
      tick.value = 1;
      return;
    }
    badge.value = withSpring(1, SPRING_SNAP);
    tick.value = withDelay(140, withSpring(1, SPRING_SNAP));
  }, [reduceMotion, badge, tick]);

  const badgeStyle = useAnimatedStyle(() => ({
    opacity: badge.value,
    transform: [{ scale: 0.6 + badge.value * 0.4 }],
  }));
  const tickStyle = useAnimatedStyle(() => ({
    opacity: tick.value,
    transform: [{ rotate: "-45deg" }, { scale: tick.value }],
  }));

  return (
    <Animated.View
      accessible
      accessibilityRole="image"
      accessibilityLabel="Plan active"
      style={[
        checkStyles.badge,
        { backgroundColor: theme["tint-green"], borderColor: theme.jade },
        badgeStyle,
      ]}
    >
      <Animated.View style={[checkStyles.tickWrap, tickStyle]}>
        <View style={[checkStyles.tickLong, { backgroundColor: theme.jade }]} />
        <View style={[checkStyles.tickShort, { backgroundColor: theme.jade }]} />
      </Animated.View>
    </Animated.View>
  );
}

const checkStyles = StyleSheet.create({
  badge: {
    width: 72,
    height: 72,
    borderRadius: radii.tag,
    borderWidth: 2,
    alignItems: "center",
    justifyContent: "center",
  },
  // L-shape rotated -45deg forms a checkmark.
  tickWrap: { width: 30, height: 18, marginTop: -4 },
  tickLong: { position: "absolute", left: 0, bottom: 0, width: 30, height: 4, borderRadius: radii.tag },
  tickShort: { position: "absolute", left: 0, bottom: 0, width: 4, height: 16, borderRadius: radii.tag },
});

/**
 * Lightweight success after lab/store activate — never invents a fake IAP receipt.
 */
export default function PurchasedScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const theme = useThemeColors();
  const styles = useMemo(() => makeStyles(theme), [theme]);
  const { plan } = useLocalSearchParams<{ plan?: string }>();
  const candidate = useSessionStore((s) => s.candidate);
  const planLabel = (plan || candidate?.plan || "your plan").toString();
  const cap = candidate?.applications_daily_cap ?? 0;
  const honesty = storeBillingEnabled()
    ? "Your store subscription is active for this account."
    : allowQaEntitlements()
      ? "Lab entitlement activated — not a real App Store or Play purchase."
      : "Plan status refreshed from your account.";

  const unlocked = [
    "AI-tailored resume and cover letter drafts for each job — you approve every one",
    cap > 0
      ? `Up to ${cap} prepared applications a day`
      : "A daily cap on prepared applications that protects your reputation",
    "Assisted apply: we prefill, you press submit — nothing is marked Applied without your confirmation",
    "Explainable fit scores based on skills and experience — never a chance of being hired",
  ];

  return (
    <View
      style={[
        styles.screen,
        { paddingTop: insets.top + 24, paddingBottom: Math.max(insets.bottom, 16) + 16 },
      ]}
    >
      <ScrollView
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
        style={styles.flex}
      >
        <View style={styles.checkRow}>
          <SuccessCheck theme={theme} />
        </View>
        <EnterUp style={styles.body}>
          <Text style={styles.kicker}>You’re set</Text>
          <Text style={styles.title}>
            {planLabel.charAt(0).toUpperCase() + planLabel.slice(1)} is active
          </Text>
          <Text style={styles.sub}>
            {honesty}
            {cap > 0 ? ` You can prepare up to ${cap} applications a day with this plan.` : ""}{" "}
            Fit scores stay skills-based — never a chance of getting hired.
          </Text>
        </EnterUp>

        <EnterUp delayMs={120} style={styles.card}>
          <Text style={styles.cardTitle}>What’s unlocked</Text>
          {unlocked.map((line) => (
            <View key={line} style={styles.unlockRow}>
              <Text style={styles.bullet}>✓</Text>
              <Text style={styles.unlockText}>{line}</Text>
            </View>
          ))}
        </EnterUp>
      </ScrollView>

      <View style={styles.footer}>
        <Button
          label="Continue to Discover"
          onPress={() => router.replace("/(tabs)/discover")}
        />
        <Button
          label="Prepare an application"
          variant="secondary"
          onPress={() => router.replace("/(tabs)/saved")}
        />
      </View>
    </View>
  );
}

const makeStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    screen: {
      flex: 1,
      paddingHorizontal: parseInt(space.screenX, 10),
      backgroundColor: theme.paper,
    },
    flex: { flex: 1 },
    scroll: { gap: 20, paddingBottom: 16 },
    checkRow: { paddingTop: 24, alignItems: "flex-start", flexShrink: 0 },
    body: { gap: 12, flexShrink: 0 },
    kicker: {
      fontSize: fontSizes.label,
      fontWeight: "600",
      letterSpacing: 0.96,
      textTransform: "uppercase",
      color: theme.jade,
    },
    title: {
      fontFamily: "SpaceGrotesk_600SemiBold",
      fontSize: fontSizes.headline,
      fontWeight: "600",
      letterSpacing: -0.4,
      lineHeight: 34,
      color: theme.ink,
    },
    sub: {
      fontFamily: "Inter_400Regular",
      fontSize: fontSizes.body,
      lineHeight: 22,
      color: theme.muted,
    },
    card: {
      padding: 16,
      borderRadius: radii.button,
      backgroundColor: theme.surface,
      borderWidth: 1,
      borderColor: theme.line,
      gap: 12,
      flexShrink: 0,
    },
    cardTitle: {
      fontFamily: "SpaceGrotesk_600SemiBold",
      fontSize: fontSizes.lead,
      color: theme.ink,
    },
    unlockRow: { flexDirection: "row", gap: 10, alignItems: "flex-start" },
    bullet: { fontSize: fontSizes.body, fontWeight: "700", color: theme.jade, width: 16, lineHeight: 21 },
    unlockText: { flex: 1, fontSize: fontSizes.body, lineHeight: 21, color: theme.ink },
    footer: { gap: 10, flexShrink: 0 },
  });
