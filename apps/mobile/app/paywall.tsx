import { EnterUp } from "@/components/job/EnterUp";
import { apiPost } from "@/lib/api";
import {
  allowQaEntitlements,
  betaModeEnabled,
  paywallModeLabel,
  purchaseHonestyLine,
  purchasesAvailable,
  storeBillingEnabled,
} from "@/lib/billing/honesty";
import { SPRING_SNAP } from "@/lib/motion/easing";
import { useReducedMotion } from "@/lib/motion/useReducedMotion";
import { useThemeColors, type ThemeColors } from "@/lib/theme/colors";
import { PLUS_LOCALIZED_PRICE, plusPriceLine } from "@/stores/subscription";
import { useSessionStore } from "@/stores/session";
import { space } from "@hireasian/tokens";
import { useRouter } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import Animated, {
  interpolateColor,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { fontSizes, radii } from "@/lib/theme/type";

const FEATURES = [
  {
    title: "AI-tailored applications",
    body: "Every resume and cover letter matched to the job, approved by you",
  },
  {
    title: "Daily application caps that protect your reputation",
    body: "10 a day on Quarterly and Yearly · 50 on Diamond",
  },
  {
    title: "Assisted apply — you press submit",
    body: "We prefill; you confirm. No bots, no CAPTCHA solving.",
  },
  {
    title: "Fit scores you can explain",
    body: "Skills, experience, salary, industry, logistics — never a chance of being hired",
  },
] as const;

type PlanKey = "quarterly" | "yearly" | "diamond";

const PLANS: Record<PlanKey, { name: string; cadence: string; cap: string }> = {
  quarterly: { name: "Quarterly", cadence: "Billed every 3 months", cap: "10 applications a day" },
  yearly: { name: "Yearly", cadence: "Billed every 12 months", cap: "10 applications a day" },
  diamond: { name: "Diamond", cadence: "Highest daily cap", cap: "50 applications a day" },
};
const PLAN_ORDER: PlanKey[] = ["quarterly", "yearly", "diamond"];

function primaryLabel(plan: PlanKey): string {
  const name = PLANS[plan].name;
  if (storeBillingEnabled()) return `Continue with ${name}`;
  if (allowQaEntitlements()) return `Activate ${name} (lab)`;
  return "Continue browsing";
}

/** Restore / cancel / expiry guidance — honest about whether store billing is live. */
function billingGuidance(): { restore: string; cancel: string; expiry: string } {
  if (storeBillingEnabled()) {
    return {
      restore:
        "Restore purchases: already subscribed on this Apple ID or Google account? Use Restore purchase above to bring your plan back.",
      cancel:
        "Cancellation: manage or cancel any time in your App Store or Google Play subscription settings. Deleting the app does not cancel it.",
      expiry:
        "Expiration: if a plan lapses you keep your profile and saved jobs, but preparing new applications pauses until you renew.",
    };
  }
  if (allowQaEntitlements()) {
    return {
      restore:
        "Restore purchases: not available yet. It will work once store billing is live. Lab entitlements are not real purchases and cannot be restored.",
      cancel:
        "Cancellation: there is nothing to cancel in lab mode. Store cancellation will be available when store billing is live.",
      expiry:
        "Expiration: lab entitlements have no receipt or renewal date. Real expiry applies once store billing is live.",
    };
  }
  return {
    restore: "Restore purchases will be available when store billing is live.",
    cancel: "Cancellation will be available in your store account when store billing is live.",
    expiry: "Expiration rules will be shown here once store billing is live. Nothing is charged today.",
  };
}

function PlanCard({
  plan,
  selected,
  disabled,
  busy,
  onSelect,
  theme,
  styles,
}: {
  plan: PlanKey;
  selected: boolean;
  disabled: boolean;
  busy: boolean;
  onSelect: () => void;
  theme: ThemeColors;
  styles: ReturnType<typeof makeStyles>;
}) {
  const reduceMotion = useReducedMotion();
  const progress = useSharedValue(selected ? 1 : 0);

  useEffect(() => {
    progress.value = reduceMotion ? (selected ? 1 : 0) : withSpring(selected ? 1 : 0, SPRING_SNAP);
  }, [selected, reduceMotion, progress]);

  const line = theme.line;
  const jade = theme.jade;
  const surface = theme.surface;
  const tint = theme["tint-green"];

  const animStyle = useAnimatedStyle(() => ({
    borderColor: interpolateColor(progress.value, [0, 1], [line, jade]),
    backgroundColor: interpolateColor(progress.value, [0, 1], [surface, tint]),
    transform: [{ scale: reduceMotion ? 1 : 1 + progress.value * 0.012 }],
  }));

  const meta = PLANS[plan];
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ selected, disabled }}
      accessibilityLabel={`${meta.name}, ${meta.cap}`}
      disabled={disabled}
      onPress={onSelect}
      style={disabled ? styles.planMuted : undefined}
    >
      <Animated.View style={[styles.planCard, animStyle]}>
        <View style={styles.planTop}>
          <View style={styles.planHeadCopy}>
            <Text style={styles.planTitle}>{meta.name}</Text>
            <Text style={styles.planBody}>
              {busy ? "Activating…" : `${meta.cap} · ${meta.cadence}`}
            </Text>
          </View>
          <Text style={styles.planPrice}>{purchasesAvailable() ? PLUS_LOCALIZED_PRICE : "—"}</Text>
        </View>
        <View style={[styles.radio, selected && styles.radioOn]}>
          {selected ? <View style={styles.radioDot} /> : null}
        </View>
      </Animated.View>
    </Pressable>
  );
}

export default function PaywallScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const theme = useThemeColors();
  const styles = useMemo(() => makeStyles(theme), [theme]);
  const setSession = useSessionStore((s) => s.setSession);
  const refreshMe = useSessionStore((s) => s.refreshMe);
  const accessToken = useSessionStore((s) => s.accessToken);
  const candidate = useSessionStore((s) => s.candidate);
  const [selected, setSelected] = useState<PlanKey>("yearly");
  const [busy, setBusy] = useState<PlanKey | null>(null);
  const [error, setError] = useState<string | null>(null);
  const guidance = billingGuidance();

  const onRestore = () => {
    if (storeBillingEnabled()) {
      Alert.alert(
        "Restore purchase",
        "Store restore will appear here when App Store / Play Billing is connected.",
      );
      return;
    }
    Alert.alert(
      "Restore unavailable",
      "Store billing is not live yet, so there is nothing to restore. Restore will be available when store billing is live.",
    );
  };

  const activate = async (plan: PlanKey) => {
    setError(null);
    if (!accessToken) {
      setError("Finish onboarding so we can attach a plan to your account.");
      return;
    }
    if (storeBillingEnabled()) {
      setError(
        "The store purchase flow is not finished yet. When connected, this button will open the store sheet.",
      );
      return;
    }
    if (!allowQaEntitlements()) {
      setError(
        "This release build does not activate paid plans without a real store purchase. You can still browse Discover.",
      );
      return;
    }
    if (candidate?.resume_ready === false) {
      Alert.alert("Resume required", "Add and confirm your resume before preparing applications.");
      router.replace("/resume");
      return;
    }
    setBusy(plan);
    try {
      const res = await apiPost<{
        data: {
          plan: string;
          can_prepare: boolean;
          resume_ready?: boolean;
          applications_daily_cap: number;
          applications_count_day: number;
        };
      }>("/api/v1/entitlements/plan", { plan });
      if (candidate) {
        await setSession(accessToken, {
          ...candidate,
          plan: res.data.plan,
          can_prepare: res.data.can_prepare,
          resume_ready: res.data.resume_ready ?? candidate.resume_ready,
          applications_daily_cap: res.data.applications_daily_cap,
          applications_count_day: res.data.applications_count_day,
        });
      }
      await refreshMe();
      router.replace({
        pathname: "/purchased",
        params: { plan: res.data.plan || plan },
      });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn’t activate the plan. Check your connection.");
    } finally {
      setBusy(null);
    }
  };

  const purchasesLive = purchasesAvailable();

  return (
    <View testID="paywall-screen" style={[styles.screen, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <Pressable
          testID="paywall-close"
          accessibilityRole="button"
          accessibilityLabel="Close"
          onPress={() => router.replace("/(tabs)/discover")}
          style={styles.closeBtn}
        >
          <Text style={styles.closeMark}>✕</Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Restore purchase"
          onPress={onRestore}
          style={styles.restoreBtn}
        >
          <Text style={styles.restore}>Restore purchase</Text>
        </Pressable>
      </View>

      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <EnterUp>
          <Text style={styles.kicker}>Subscribe to apply</Text>
          <Text style={styles.headline}>Pick a plan to prepare applications</Text>
        </EnterUp>

        <EnterUp delayMs={70} style={styles.trialNote}>
          <Text style={styles.trialNoteText} testID="paywall-mode-label">
            Onboarding and Discover stay available. Preparing an application needs an active plan.{" "}
            {paywallModeLabel()}
            {betaModeEnabled() ? " " : " Prices show as store-localized strings. "}
            No Plus tier or free trial in this build.
          </Text>
        </EnterUp>

        <EnterUp delayMs={140} style={styles.features}>
          {FEATURES.map((f) => (
            <View key={f.title} style={styles.featureRow}>
              <View style={styles.featureIcon}>
                <Text style={styles.featureIconMark}>✦</Text>
              </View>
              <View style={styles.featureCopy}>
                <Text style={styles.featureTitle}>{f.title}</Text>
                <Text style={styles.featureBody}>{f.body}</Text>
              </View>
            </View>
          ))}
        </EnterUp>

        <EnterUp delayMs={200} style={styles.planList}>
          <View accessibilityRole="radiogroup" style={styles.planList}>
            {PLAN_ORDER.map((plan) => (
              <PlanCard
                key={plan}
                plan={plan}
                selected={selected === plan}
                disabled={busy !== null || !purchasesAvailable()}
                busy={busy === plan}
                onSelect={() => setSelected(plan)}
                theme={theme}
                styles={styles}
              />
            ))}
          </View>
          {!purchasesLive ? (
            <Text style={styles.planNote} testID="paywall-unavailable-note">
              Purchases unavailable in this build.
            </Text>
          ) : null}
        </EnterUp>

        <EnterUp delayMs={240} style={styles.guidance}>
          <Text style={styles.guidanceTitle}>Restore, cancel and expiry</Text>
          <Text style={styles.guidanceText}>{guidance.restore}</Text>
          <Text style={styles.guidanceText}>{guidance.cancel}</Text>
          <Text style={styles.guidanceText}>{guidance.expiry}</Text>
          {!storeBillingEnabled() && allowQaEntitlements() ? (
            <Text style={styles.labTag}>Lab build · entitlements are not real purchases</Text>
          ) : null}
        </EnterUp>
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 16) + 12 }]}>
        {error ? (
          <View accessibilityRole="alert" style={styles.errorBox}>
            <Text style={styles.errorText}>{error}</Text>
            {busy === null && purchasesAvailable() ? (
              <Pressable
                accessibilityRole="button"
                onPress={() => void activate(selected)}
                style={styles.retryBtn}
              >
                <Text style={styles.retryText}>Retry</Text>
              </Pressable>
            ) : null}
          </View>
        ) : null}
        <View style={styles.priceRow}>
          <Text style={styles.price}>{purchasesAvailable() ? PLUS_LOCALIZED_PRICE : "—"}</Text>
        </View>
        <Text style={styles.priceSub}>
          {purchasesAvailable() ? `${plusPriceLine()} ${purchaseHonestyLine()}` : purchaseHonestyLine()}
        </Text>
        <Pressable
          testID="paywall-primary-cta"
          accessibilityRole="button"
          accessibilityState={{ disabled: busy !== null, busy: busy !== null }}
          style={[styles.primary, busy !== null && styles.primaryBusy]}
          disabled={busy !== null}
          onPress={() => {
            if (!purchasesLive) {
              router.replace("/(tabs)/discover");
              return;
            }
            void activate(selected);
          }}
        >
          <Text style={styles.primaryText}>
            {busy !== null ? "Activating…" : primaryLabel(selected)}
          </Text>
        </Pressable>
        <Pressable
          testID="paywall-browse-secondary"
          accessibilityRole="button"
          onPress={() => router.replace("/(tabs)/discover")}
          style={styles.secondary}
        >
          <Text style={styles.secondaryText}>Browse jobs without applying</Text>
        </Pressable>
      </View>
    </View>
  );
}

const makeStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: theme.paper },
    header: {
      height: 56,
      paddingHorizontal: parseInt(space.screenX, 10),
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
    },
    closeBtn: {
      width: 44,
      height: 44,
      borderRadius: radii.tag,
      backgroundColor: theme.surface,
      borderWidth: 1,
      borderColor: theme.line,
      alignItems: "center",
      justifyContent: "center",
    },
    closeMark: { fontSize: fontSizes.lead, color: theme.ink },
    restoreBtn: { minHeight: 44, justifyContent: "center" },
    restore: { fontSize: fontSizes.body, fontWeight: "600", color: theme.ink },
    scroll: {
      paddingHorizontal: parseInt(space.screenX, 10),
      paddingBottom: 24,
      gap: 24,
    },
    kicker: {
      fontSize: fontSizes.label,
      fontWeight: "600",
      letterSpacing: 0.96,
      textTransform: "uppercase",
      color: theme.jade,
    },
    headline: {
      marginTop: 10,
      fontFamily: "SpaceGrotesk_600SemiBold",
      fontSize: fontSizes.headline,
      lineHeight: 36,
      fontWeight: "600",
      letterSpacing: -0.8,
      color: theme.ink,
    },
    trialNote: {
      padding: 14,
      borderRadius: radii.button,
      backgroundColor: theme["tint-amber"],
    },
    trialNoteText: { fontSize: fontSizes.small, lineHeight: 20, color: theme["on-tint-amber"] },
    features: { gap: 16, flexShrink: 0 },
    featureRow: { flexDirection: "row", gap: 14, alignItems: "flex-start" },
    featureIcon: {
      width: 40,
      height: 40,
      borderRadius: radii.button,
      backgroundColor: theme["tint-green"],
      alignItems: "center",
      justifyContent: "center",
      flexShrink: 0,
    },
    featureIconMark: { fontSize: fontSizes.heading, color: theme.jade },
    featureCopy: { flex: 1, gap: 2 },
    featureTitle: { fontSize: fontSizes.body, fontWeight: "600", color: theme.ink },
    featureBody: { fontSize: fontSizes.small, lineHeight: 19, color: theme.muted },
    planList: { gap: 10, flexShrink: 0 },
    planCard: {
      padding: 14,
      minHeight: 72,
      borderRadius: radii.button,
      borderWidth: 1.5,
      justifyContent: "center",
    },
    planMuted: { opacity: 0.55 },
    planTop: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      gap: 12,
      paddingRight: 32,
    },
    planHeadCopy: { flex: 1, gap: 4 },
    planTitle: { fontSize: fontSizes.lead, fontWeight: "600", color: theme.ink },
    planBody: { fontSize: fontSizes.small, lineHeight: 19, color: theme.muted },
    planPrice: {
      fontFamily: "SpaceGrotesk_600SemiBold",
      fontSize: fontSizes.small,
      color: theme.ink,
      fontVariant: ["tabular-nums"],
      flexShrink: 0,
    },
    planNote: { fontSize: fontSizes.small, lineHeight: 19, color: theme.muted },
    radio: {
      position: "absolute",
      right: 14,
      top: 14,
      width: 20,
      height: 20,
      borderRadius: radii.tag,
      borderWidth: 2,
      borderColor: theme.line,
      alignItems: "center",
      justifyContent: "center",
    },
    radioOn: { borderColor: theme.jade },
    radioDot: { width: 10, height: 10, borderRadius: radii.tag, backgroundColor: theme.jade },
    guidance: {
      padding: 14,
      borderRadius: radii.button,
      backgroundColor: theme.surface,
      borderWidth: 1,
      borderColor: theme.line,
      gap: 8,
      flexShrink: 0,
    },
    guidanceTitle: { fontSize: fontSizes.body, fontWeight: "600", color: theme.ink },
    guidanceText: { fontSize: fontSizes.small, lineHeight: 19, color: theme.muted },
    labTag: {
      alignSelf: "flex-start",
      fontSize: fontSizes.label,
      fontWeight: "600",
      color: theme["on-tint-amber"],
      backgroundColor: theme["tint-amber"],
      paddingHorizontal: 8,
      paddingVertical: 4,
      borderRadius: radii.sm,
      overflow: "hidden",
    },
    footer: {
      paddingHorizontal: parseInt(space.screenX, 10),
      paddingTop: 16,
      borderTopWidth: 1,
      borderTopColor: theme.line,
      backgroundColor: theme.surface,
      gap: 10,
    },
    errorBox: {
      padding: 12,
      borderRadius: radii.button,
      backgroundColor: theme["tint-red"],
      gap: 8,
    },
    errorText: { fontSize: fontSizes.small, lineHeight: 19, color: theme["on-tint-red"] },
    retryBtn: { alignSelf: "flex-start", minHeight: 44, justifyContent: "center" },
    retryText: { fontSize: fontSizes.body, fontWeight: "600", color: theme["on-tint-red"] },
    priceRow: { flexDirection: "row", alignItems: "baseline", flexWrap: "wrap", gap: 6 },
    price: {
      fontFamily: "SpaceGrotesk_700Bold",
      fontSize: fontSizes.headline,
      fontWeight: "700",
      color: theme.ink,
      fontVariant: ["tabular-nums"],
    },
    priceSub: { fontSize: fontSizes.small, color: theme.muted, lineHeight: 20 },
    primary: {
      height: 56,
      borderRadius: radii.button,
      backgroundColor: theme.jade,
      alignItems: "center",
      justifyContent: "center",
    },
    primaryBusy: { opacity: 0.7 },
    primaryText: { color: theme.surface, fontWeight: "600", fontSize: fontSizes.lead },
    secondary: { minHeight: 44, alignItems: "center", justifyContent: "center" },
    secondaryText: { fontSize: fontSizes.body, fontWeight: "600", color: theme.ink },
  });
