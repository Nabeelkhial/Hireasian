import { EnterUp } from "@/components/job/EnterUp";
import { apiPost } from "@/lib/api";
import {
  allowQaEntitlements,
  paywallModeLabel,
  paywallPrimaryCtaLabel,
  purchaseHonestyLine,
  purchasesAvailable,
  storeBillingEnabled,
} from "@/lib/billing/honesty";
import { PLAN_LINES, PLUS_LOCALIZED_PRICE, plusPriceLine } from "@/stores/subscription";
import { useSessionStore } from "@/stores/session";
import { colors, radius, space } from "@hireasian/tokens";
import { useRouter } from "expo-router";
import { useState } from "react";
import { Alert, ScrollView, Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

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

export default function PaywallScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const setSession = useSessionStore((s) => s.setSession);
  const refreshMe = useSessionStore((s) => s.refreshMe);
  const accessToken = useSessionStore((s) => s.accessToken);
  const candidate = useSessionStore((s) => s.candidate);
  const [busy, setBusy] = useState<PlanKey | null>(null);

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
      "In-app purchases are not connected in this build, so there is nothing to restore. Browse jobs without applying, or use lab entitlements only in development builds.",
    );
  };

  const activate = async (plan: PlanKey) => {
    if (!accessToken) {
      Alert.alert("Sign in required", "Finish onboarding so we can attach a plan to your account.");
      return;
    }
    if (storeBillingEnabled()) {
      Alert.alert(
        "Store billing",
        "Purchase flow is not finished yet. When connected, this button will open the store sheet.",
      );
      return;
    }
    if (!allowQaEntitlements()) {
      Alert.alert(
        "Subscription not available",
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
      Alert.alert("Couldn’t activate plan", e instanceof Error ? e.message : "Try again");
    } finally {
      setBusy(null);
    }
  };

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <Pressable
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
        >
          <Text style={styles.restore}>Restore purchase</Text>
        </Pressable>
      </View>

      <ScrollView
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
      >
        <EnterUp>
          <Text style={styles.kicker}>Subscribe to apply</Text>
          <Text style={styles.headline}>Pick a plan to prepare applications</Text>
        </EnterUp>

        <EnterUp delayMs={70} style={styles.trialNote}>
          <Text style={styles.trialNoteText}>
            Onboarding and Discover stay available. Preparing an application needs an active plan.{" "}
            {paywallModeLabel()} Prices show as store-localized strings (
            {PLUS_LOCALIZED_PRICE}) — never a hard-coded US$9.99. No Plus tier or free trial in
            this build.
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
          {(Object.keys(PLAN_LINES) as PlanKey[]).map((plan) => (
            <Pressable
              key={plan}
              accessibilityRole="button"
              accessibilityState={{ disabled: !purchasesAvailable() || busy !== null }}
              disabled={busy !== null || !purchasesAvailable()}
              onPress={() => void activate(plan)}
              style={[styles.planCard, !purchasesAvailable() && styles.planCardMuted]}
            >
              <Text style={styles.planTitle}>{plan.charAt(0).toUpperCase() + plan.slice(1)}</Text>
              <Text style={styles.planBody}>
                {busy === plan
                  ? "Activating…"
                  : purchasesAvailable()
                    ? PLAN_LINES[plan]
                    : "Purchases unavailable in this build"}
              </Text>
            </Pressable>
          ))}
        </EnterUp>
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 16) + 12 }]}>
        <View style={styles.priceRow}>
          <Text style={styles.price}>
            {purchasesAvailable() ? PLUS_LOCALIZED_PRICE : "—"}
          </Text>
        </View>
        <Text style={styles.priceSub}>
          {purchasesAvailable()
            ? `${plusPriceLine()} ${purchaseHonestyLine()}`
            : purchaseHonestyLine()}
        </Text>
        <Pressable
          accessibilityRole="button"
          style={styles.primary}
          disabled={busy !== null}
          onPress={() => {
            if (!purchasesAvailable()) {
              router.replace("/(tabs)/discover");
              return;
            }
            void activate("yearly");
          }}
        >
          <Text style={styles.primaryText}>
            {busy === "yearly" ? "Activating…" : paywallPrimaryCtaLabel()}
          </Text>
        </Pressable>
        <Pressable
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

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.paper },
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
    borderRadius: 22,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
    alignItems: "center",
    justifyContent: "center",
  },
  closeMark: { fontSize: 16, color: colors.ink },
  restore: { fontSize: 14, fontWeight: "600", color: colors.ink },
  scroll: {
    paddingHorizontal: parseInt(space.screenX, 10),
    paddingBottom: 24,
    gap: 24,
  },
  kicker: {
    fontSize: 12,
    fontWeight: "600",
    letterSpacing: 0.96,
    textTransform: "uppercase",
    color: colors.jade,
  },
  headline: {
    marginTop: 10,
    fontFamily: "SpaceGrotesk_600SemiBold",
    fontSize: 32,
    lineHeight: 34,
    fontWeight: "600",
    letterSpacing: -0.8,
    color: colors.ink,
  },
  trialNote: {
    padding: 14,
    borderRadius: 14,
    backgroundColor: colors["tint-amber"],
  },
  trialNoteText: {
    fontSize: 13,
    lineHeight: 20,
    color: colors["on-tint-amber"],
  },
  features: { gap: 16, flexShrink: 0 },
  featureRow: { flexDirection: "row", gap: 14, alignItems: "flex-start" },
  featureIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: colors["tint-green"],
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },
  featureIconMark: { fontSize: 18, color: colors.jade },
  featureCopy: { flex: 1, gap: 2 },
  featureTitle: { fontSize: 15, fontWeight: "600", color: colors.ink },
  featureBody: { fontSize: 13, lineHeight: 19, color: colors.muted },
  planList: { gap: 10, flexShrink: 0 },
  planCard: {
    padding: 14,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.surface,
    gap: 4,
  },
  planCardMuted: { opacity: 0.55 },
  planTitle: { fontSize: 16, fontWeight: "600", color: colors.ink },
  planBody: { fontSize: 13, lineHeight: 19, color: colors.muted },
  footer: {
    paddingHorizontal: parseInt(space.screenX, 10),
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: colors.line,
    backgroundColor: colors.surface,
    gap: 10,
  },
  priceRow: {
    flexDirection: "row",
    alignItems: "baseline",
    flexWrap: "wrap",
    gap: 6,
  },
  price: {
    fontFamily: "SpaceGrotesk_700Bold",
    fontSize: 28,
    fontWeight: "700",
    color: colors.ink,
  },
  priceSub: { fontSize: 13, color: colors.muted, lineHeight: 20 },
  primary: {
    height: 56,
    borderRadius: parseInt(radius.button, 10),
    backgroundColor: colors.jade,
    alignItems: "center",
    justifyContent: "center",
  },
  primaryText: { color: colors.surface, fontWeight: "600", fontSize: 16 },
  secondary: {
    height: 36,
    alignItems: "center",
    justifyContent: "center",
  },
  secondaryText: { fontSize: 14, fontWeight: "600", color: colors.ink },
});
