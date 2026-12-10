import { ON_DARK } from "@/components/dashboard/Dashboard";
import { DataState } from "@/components/ui/DataState";
import { userFacingApiError } from "@/lib/apiErrors";
import { EnterUp } from "@/components/job/EnterUp";
import { apiPost } from "@/lib/api";
import {
  allowQaEntitlements,
  paywallModeLabel,
  purchaseHonestyLine,
  purchasesAvailable,
  storeBillingEnabled,
} from "@/lib/billing/honesty";
import { SPRING_SNAP } from "@/lib/motion/easing";
import { useReducedMotion } from "@/lib/motion/useReducedMotion";
import { useThemeColors, type ThemeColors } from "@/lib/theme/colors";
import { CountUp } from "@/components/motion/CountUp";
import { Magnetic } from "@/components/motion/Magnetic";
import { PressScale } from "@/components/motion/PressScale";
import { hapticLight } from "@/lib/haptics";
import { PLAN_ORDER, PLANS, perMonthCents, savePercent, usd, type PlanKey } from "@/stores/subscription";
import { useSessionStore } from "@/stores/session";
import { space } from "@hireasian/tokens";
import { useRouter } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import Animated, {
  FadeIn,
  FadeOut,
  LinearTransition,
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
    body: "Up to 10 applications a day on every plan",
  },
  {
    title: "Assisted apply: you press submit",
    body: "We prefill; you confirm. No bots, no CAPTCHA solving.",
  },
  {
    title: "Fit scores you can explain",
    body: "Skills, experience, salary, industry, logistics. A fit score, not a hiring prediction",
  },
] as const;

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
  const save = savePercent(plan);
  return (
    <Pressable
      testID={`paywall-plan-${plan}`}
      accessibilityRole="radio"
      accessibilityState={{ selected, disabled }}
      accessibilityLabel={`${meta.name}, ${usd(perMonthCents(plan))} a month, ${meta.billed}${save ? `, save ${save}%` : ""}`}
      disabled={disabled}
      onPress={() => {
        hapticLight();
        onSelect();
      }}
    >
      <Animated.View layout={reduceMotion ? undefined : LinearTransition.springify().damping(18)} style={[styles.planCard, animStyle]}>
        <View style={styles.planTop}>
          <View style={[styles.radio, selected && styles.radioOn]}>
            {selected ? <View style={styles.radioDot} /> : null}
          </View>
          <View style={styles.planHeadCopy}>
            <View style={styles.planNameRow}>
              <Text style={styles.planTitle}>{meta.name}</Text>
              {save > 0 ? <Text style={styles.saveBadge}>Save {save}%</Text> : null}
            </View>
            <Text style={styles.planBody}>{busy ? "Activating…" : meta.billed}</Text>
          </View>
          <View style={styles.planPriceCol}>
            <Text style={styles.planPrice}>{usd(perMonthCents(plan))}</Text>
            <Text style={styles.planPer}>per month</Text>
          </View>
        </View>
        {selected ? (
          <Animated.View entering={reduceMotion ? undefined : FadeIn.duration(220)} exiting={reduceMotion ? undefined : FadeOut.duration(120)} style={styles.planMore}>
            <Text style={styles.planMoreText}>10 AI-tailored applications a day · fit scores · interview prep</Text>
          </Animated.View>
        ) : null}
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
  const [selected, setSelected] = useState<PlanKey>("quarterly");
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
      setError(userFacingApiError(e, "Couldn’t activate the plan. Check your connection."));
    } finally {
      setBusy(null);
    }
  };

  const purchasesLive = purchasesAvailable();

  // Free launch: nothing to buy. Say so plainly instead of showing plans and prices.
  if (candidate?.free_launch) {
    const cap = candidate.applications_daily_cap || 10;
    return (
      <View testID="paywall-screen" style={[styles.screen, { paddingTop: insets.top }]}>
        <DataState
          fill
          kind="info"
          title="OpenJobClaw is free right now"
          body={`Every feature is included: matches, fit scores, tailored resumes, interview practice and up to ${cap} applications a day. No card, no trial.`}
          actionLabel="Back to jobs"
          onAction={() => (router.canGoBack() ? router.back() : router.replace("/(tabs)"))}
        />
      </View>
    );
  }

  return (
    <View testID="paywall-screen" style={styles.screen}>
      <ScrollView contentContainerStyle={styles.scrollOuter} showsVerticalScrollIndicator={false}>
        <View style={[styles.hero, { paddingTop: insets.top + 8 }]}>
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
            <Pressable accessibilityRole="button" accessibilityLabel="Restore purchase" onPress={onRestore} style={styles.restoreBtn}>
              <Text style={styles.restore}>Restore</Text>
            </Pressable>
          </View>
          <EnterUp>
            <Text style={styles.kicker}>OpenJobClaw Plus</Text>
            <Text style={styles.headline}>Land the role.{"\n"}Ten tailored applications a day.</Text>
          </EnterUp>
          <EnterUp delayMs={90} style={styles.heroPrice}>
            <CountUp
              testID="paywall-total"
              value={perMonthCents(selected)}
              duration={480}
              format={usd}
              style={styles.heroPriceNum}
            />
            <Text style={styles.heroPricePer}>/ month</Text>
          </EnterUp>
          <Text style={styles.heroBilled}>
            {PLANS[selected].months === 1 ? "Billed monthly. Cancel any time." : `${usd(PLANS[selected].usdCents)} billed every ${PLANS[selected].months === 3 ? "3 months" : "year"}. Save ${savePercent(selected)}% vs monthly.`}
          </Text>
        </View>

        <View style={styles.scroll}>
          <EnterUp delayMs={160} style={styles.planList}>
            <View accessibilityRole="radiogroup" style={styles.planList}>
              {PLAN_ORDER.map((plan) => (
                <PlanCard
                  key={plan}
                  plan={plan}
                  selected={selected === plan}
                  disabled={busy !== null}
                  busy={busy === plan}
                  onSelect={() => setSelected(plan)}
                  theme={theme}
                  styles={styles}
                />
              ))}
            </View>
            <Text style={styles.planNote} testID="paywall-mode-label">
              Prices in US dollars; the store charges your local currency.{" "}
              {purchasesLive ? paywallModeLabel() : "Checkout isn’t live in this build, so nothing is charged."}
            </Text>
          </EnterUp>

          <View style={styles.features}>
            <Text style={styles.sectionTitle}>Everything in Plus</Text>
            {FEATURES.map((f, i) => (
              <EnterUp key={f.title} delayMs={220 + i * 60} style={styles.featureRow}>
                <View style={styles.featureIcon}>
                  <Text style={styles.featureIconMark}>✓</Text>
                </View>
                <View style={styles.featureCopy}>
                  <Text style={styles.featureTitle}>{f.title}</Text>
                  <Text style={styles.featureBody}>{f.body}</Text>
                </View>
              </EnterUp>
            ))}
          </View>

          <View style={styles.guidance}>
            <Text style={styles.guidanceTitle}>Restore, cancel and expiry</Text>
            <Text style={styles.guidanceText}>{guidance.restore}</Text>
            <Text style={styles.guidanceText}>{guidance.cancel}</Text>
            <Text style={styles.guidanceText}>{guidance.expiry}</Text>
            {!storeBillingEnabled() && allowQaEntitlements() ? (
              <Text style={styles.labTag}>Lab build · entitlements are not real purchases</Text>
            ) : null}
          </View>
        </View>
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 16) + 8 }]}>
        {error ? (
          <View accessibilityRole="alert" style={styles.errorBox}>
            <Text style={styles.errorText}>{error}</Text>
            {busy === null && purchasesLive ? (
              <Pressable accessibilityRole="button" onPress={() => void activate(selected)} style={styles.retryBtn}>
                <Text style={styles.retryText}>Retry</Text>
              </Pressable>
            ) : null}
          </View>
        ) : null}
        <Magnetic>
          <PressScale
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
            <Text style={styles.primaryText}>{busy !== null ? "Activating…" : primaryLabel(selected)}</Text>
          </PressScale>
        </Magnetic>
        <Text style={styles.priceSub}>{purchaseHonestyLine()}</Text>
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
    scrollOuter: { paddingBottom: 24 },
    hero: {
      backgroundColor: "#14171A",
      paddingHorizontal: parseInt(space.screenX, 10),
      paddingBottom: 28,
      borderBottomLeftRadius: 32,
      borderBottomRightRadius: 32,
      overflow: "hidden",
    },
    heroPrice: { flexDirection: "row", alignItems: "baseline", gap: 8, marginTop: 22 },
    heroPriceNum: {
      fontFamily: "SpaceGrotesk_700Bold",
      fontSize: 52,
      lineHeight: 58,
      fontWeight: "700",
      letterSpacing: -1.5,
      color: ON_DARK,
      fontVariant: ["tabular-nums"],
    },
    heroPricePer: { fontSize: fontSizes.lead, color: "rgba(255,255,255,0.7)", fontWeight: "600" },
    heroBilled: { marginTop: 4, fontSize: fontSizes.small, color: "#6AD4AD", fontWeight: "600" },
    sectionTitle: { fontFamily: "SpaceGrotesk_600SemiBold", fontSize: fontSizes.heading, fontWeight: "600", color: theme.ink },
    header: { height: 52, flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 12 },
    closeBtn: { width: 40, height: 40, borderRadius: 20, backgroundColor: "rgba(255,255,255,0.12)", alignItems: "center", justifyContent: "center" },
    closeMark: { fontSize: fontSizes.body, color: ON_DARK },
    restoreBtn: { minHeight: 44, justifyContent: "center" },
    restore: { fontSize: fontSizes.body, fontWeight: "600", color: "rgba(255,255,255,0.85)" },
    scroll: { paddingHorizontal: parseInt(space.screenX, 10), paddingTop: 20, gap: 28 },
    kicker: { fontSize: fontSizes.label, fontWeight: "700", letterSpacing: 1.2, textTransform: "uppercase", color: "#6AD4AD" },
    headline: { marginTop: 10, fontFamily: "SpaceGrotesk_600SemiBold", fontSize: 30, lineHeight: 36, fontWeight: "600", letterSpacing: -0.8, color: ON_DARK },
    features: { gap: 16, flexShrink: 0 },
    featureRow: { flexDirection: "row", gap: 14, alignItems: "flex-start" },
    featureIcon: { width: 28, height: 28, borderRadius: 14, backgroundColor: theme.jade, alignItems: "center", justifyContent: "center", flexShrink: 0, marginTop: 1 },
    featureIconMark: { fontSize: 14, fontWeight: "800", color: ON_DARK },
    featureCopy: { flex: 1, gap: 2 },
    featureTitle: { fontSize: fontSizes.body, fontWeight: "600", color: theme.ink },
    featureBody: { fontSize: fontSizes.small, lineHeight: 19, color: theme.muted },
    planList: { gap: 10, flexShrink: 0 },
    planCard: { padding: 16, minHeight: 76, borderRadius: 20, borderWidth: 2, justifyContent: "center" },
    planTop: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
    },
    planNameRow: { flexDirection: "row", alignItems: "center", gap: 8 },
    saveBadge: {
      fontSize: fontSizes.label,
      fontWeight: "700",
      color: theme.surface,
      backgroundColor: theme.jade,
      paddingHorizontal: 7,
      paddingVertical: 2,
      borderRadius: 999,
      overflow: "hidden",
    },
    planPriceCol: { alignItems: "flex-end" },
    planPer: { fontSize: fontSizes.label, color: theme.muted },
    planMore: { marginTop: 10, paddingTop: 10, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: theme.line },
    planMoreText: { fontSize: fontSizes.small, lineHeight: 19, color: theme.ink },
    planHeadCopy: { flex: 1, gap: 4 },
    planTitle: { fontSize: fontSizes.lead, fontWeight: "600", color: theme.ink },
    planBody: { fontSize: fontSizes.small, lineHeight: 19, color: theme.muted },
    planPrice: {
      fontFamily: "SpaceGrotesk_700Bold",
      fontSize: fontSizes.heading,
      fontWeight: "700",
      color: theme.ink,
      fontVariant: ["tabular-nums"],
      flexShrink: 0,
    },
    planNote: { fontSize: fontSizes.small, lineHeight: 19, color: theme.muted },
    radio: {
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
    footer: { paddingHorizontal: parseInt(space.screenX, 10), paddingTop: 14, backgroundColor: theme.paper, gap: 8 },
    errorBox: {
      padding: 12,
      borderRadius: radii.button,
      backgroundColor: theme["tint-red"],
      gap: 8,
    },
    errorText: { fontSize: fontSizes.small, lineHeight: 19, color: theme["on-tint-red"] },
    retryBtn: { alignSelf: "flex-start", minHeight: 44, justifyContent: "center" },
    retryText: { fontSize: fontSizes.body, fontWeight: "600", color: theme["on-tint-red"] },
    priceSub: { fontSize: fontSizes.small, color: theme.muted, lineHeight: 18, textAlign: "center" },
    primary: { height: 58, borderRadius: 29, backgroundColor: theme.ink, alignItems: "center", justifyContent: "center", overflow: "hidden" },
    primaryBusy: { opacity: 0.7 },
    primaryText: { color: theme.paper, fontWeight: "700", fontSize: fontSizes.lead, letterSpacing: 0.2 },
    secondary: { minHeight: 44, alignItems: "center", justifyContent: "center" },
    secondaryText: { fontSize: fontSizes.body, fontWeight: "600", color: theme.ink },
  });
