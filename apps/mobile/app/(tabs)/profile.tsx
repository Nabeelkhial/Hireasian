import { userFacingApiError } from "@/lib/apiErrors";
import { humanEnum } from "@/lib/jobs/format";
import { BrandLoader } from "@/components/brand/BrandLoader";
import { EnterUp } from "@/components/job/EnterUp";
import { DataState } from "@/components/ui/DataState";
import { apiGet, apiPatch } from "@/lib/api";
import { Card, Meter } from "@/components/dashboard/Dashboard";
import { Icon } from "@/components/ui/Icon";
import { betaModeEnabled } from "@/lib/billing/honesty";
import { companyInitials } from "@/lib/jobs/initials";
import { useOnboardingStore } from "@/stores/onboarding";
import { useSessionStore, type SessionCandidate } from "@/stores/session";
import { useThemeColors, type ThemeColors } from "@/lib/theme/colors";
import { space } from "@hireasian/tokens";
import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useMemo, useState } from "react";
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { fontSizes, radii } from "@/lib/theme/type";

type MeResponse = SessionCandidate & {
  country?: string;
  plan: string;
  applications_daily_cap: number;
  applications_count_day: number;
  can_prepare: boolean;
  resume_status?: string;
  resume_ready?: boolean;
  discoverable_to_employers?: boolean;
};

export default function ProfileScreen() {
  const theme = useThemeColors();
  const styles = useMemo(() => makeStyles(theme), [theme]);
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const accessToken = useSessionStore((s) => s.accessToken);
  const setSession = useSessionStore((s) => s.setSession);
  const clearSession = useSessionStore((s) => s.clearSession);
  const candidate = useSessionStore((s) => s.candidate);
  const { first, last, email, country } = useOnboardingStore();
  const [me, setMe] = useState<MeResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [activationError, setActivationError] = useState(false);
  const [privacyBusy, setPrivacyBusy] = useState(false);
  const [completion, setCompletion] = useState<number | null>(null);
  const [activationNext, setActivationNext] = useState<{
    id: string;
    label: string;
    guidance?: string | null;
  } | null>(null);

  const load = useCallback(async () => {
    if (!accessToken) {
      setMe(null);
      setActivationNext(null);
      setLoadError(null);
      setActivationError(false);
      return;
    }
    setLoading(true);
    setLoadError(null);
    setActivationError(false);
    try {
      const body = await apiGet<MeResponse>("/api/v1/auth/me");
      setMe(body);
      await setSession(accessToken, {
        id: String(body.id),
        email: String(body.email),
        first: String(body.first ?? ""),
        last: String(body.last ?? ""),
        plan: String(body.plan ?? ""),
        can_prepare: Boolean(body.can_prepare),
        applications_daily_cap: Number(body.applications_daily_cap ?? 0),
        applications_count_day: Number(body.applications_count_day ?? 0),
        resume_status: String(body.resume_status ?? "missing"),
        resume_ready: Boolean(body.resume_ready),
        email_verified: Boolean(body.email_verified),
        discoverable_to_employers: Boolean(body.discoverable_to_employers),
        share_resume_on_apply:
          body.share_resume_on_apply === undefined
            ? true
            : Boolean(body.share_resume_on_apply),
      });
      try {
        const act = await apiGet<{
          data: {
            steps?: Array<{
              id: string;
              label: string;
              done: boolean;
              required?: boolean;
              guidance?: string | null;
            }>;
          };
        }>("/api/v1/marketplace/me/activation");
        const steps = act.data?.steps || [];
        setCompletion(steps.length ? Math.round((steps.filter((x) => x.done).length / steps.length) * 100) : null);
        const next = steps.find((s) => s.required && !s.done) || null;
        setActivationNext(next);
      } catch {
        setActivationNext(null);
        setActivationError(true);
      }
    } catch (e) {
      setMe(null);
      setLoadError(userFacingApiError(e, "Couldn't load your profile. Try again."));
    } finally {
      setLoading(false);
    }
  }, [accessToken, setSession]);

  const discoverable = Boolean(
    me?.discoverable_to_employers ?? candidate?.discoverable_to_employers,
  );

  const onDiscoverabilityChange = async (next: boolean) => {
    if (!accessToken || privacyBusy) return;
    setPrivacyBusy(true);
    const previous = me;
    setMe((m) => (m ? { ...m, discoverable_to_employers: next } : m));
    try {
      await apiPatch("/api/v1/employer/candidate/privacy", {
        discoverable_to_employers: next,
      });
      await load();
    } catch (e) {
      setMe(previous);
      Alert.alert("Couldn’t update privacy", userFacingApiError(e, "Try again"));
    } finally {
      setPrivacyBusy(false);
    }
  };

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  const displayName =
    [me?.first || first, me?.last || last].filter(Boolean).join(" ") || "Your name";
  const subtitle = [
    me?.email || email || "Add email in onboarding",
    me?.country || country,
  ]
    .filter(Boolean)
    .join(" · ");
  const initials = companyInitials(displayName === "Your name" ? "You" : displayName);
  const plan = me?.plan || candidate?.plan || "";
  const cap = me?.applications_daily_cap ?? candidate?.applications_daily_cap ?? 0;
  const used = me?.applications_count_day ?? candidate?.applications_count_day ?? 0;
  /** Profile/plan fetch failed and nothing cached — show retry instead of fake "No active plan". */
  const profileFailed = Boolean(accessToken && loadError && !me);

  return (
    <View testID="profile-screen" style={[styles.screen, { paddingTop: insets.top + 8 }]}>
      <View style={styles.header}>
        <Text style={styles.title} accessibilityRole="header">
          Profile
        </Text>
        {loading ? <BrandLoader variant="inline" label="" style={{ paddingVertical: 0 }} /> : null}
      </View>
      {betaModeEnabled() ? (
        <Text testID="profile-beta-access" style={styles.betaBanner}>
          Beta Access — honest daily caps, no store checkout in this build.
        </Text>
      ) : null}

      <ScrollView
        contentContainerStyle={[
          styles.scroll,
          { paddingBottom: insets.bottom + 24 },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <EnterUp>
          <Card style={styles.identityCard}>
            <View style={styles.identity}>
              <View style={styles.avatar}>
                <Text style={styles.avatarText}>{initials}</Text>
              </View>
              <View style={styles.identityText}>
                <Text style={styles.name}>{displayName}</Text>
                <Text style={styles.meta} numberOfLines={1}>
                  {subtitle}
                </Text>
                <View style={styles.badges}>
                  <View style={[styles.badge, plan ? styles.badgeOn : null]}>
                    <Text style={[styles.badgeText, plan ? styles.badgeTextOn : null]}>{humanEnum(plan) ?? "Free"}</Text>
                  </View>
                  {discoverable ? (
                    <View style={styles.badge}>
                      <Icon name="eye" size={12} color={theme.muted} />
                      <Text style={styles.badgeText}>Visible to employers</Text>
                    </View>
                  ) : null}
                </View>
              </View>
            </View>
            {completion != null ? <Meter label="Profile strength" value={completion} /> : null}
          </Card>
        </EnterUp>

        {profileFailed ? (
          <View style={styles.stateBleed}>
          <DataState
            kind="error"
            title="Couldn’t load your profile"
            body={`Plan, resume status and visibility couldn’t be fetched (${loadError}). Nothing was changed.`}
            actionLabel="Retry"
            onAction={() => void load()}
          />
          </View>
        ) : (
          <>
            {activationError && !activationNext ? (
              <View style={styles.stateBleed}>
                <DataState
                  kind="error"
                  title="Couldn’t load profile steps"
                  body="We couldn’t check which setup steps are left. Your profile is unchanged."
                  actionLabel="Retry"
                  onAction={() => void load()}
                />
              </View>
            ) : null}
            {activationNext ? (
              <EnterUp delayMs={40} style={styles.activationCard}>
                <Text style={styles.sectionLabel}>Profile completeness</Text>
                <Text style={styles.planName}>{activationNext.label}</Text>
                <Text style={styles.planMeta}>
                  {activationNext.guidance ||
                    "Finish required profile steps to improve matches — we never ask for ethnicity, religion, or age."}
                </Text>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Complete ${activationNext.label}`}
                  onPress={() => {
                    if (activationNext.id === "resume" || activationNext.id === "skills") {
                      router.push("/resume");
                      return;
                    }
                    if (activationNext.id === "preferences" || activationNext.id === "roles") {
                      // Momentum step 3 = preferences bundle (no /onboarding/preferences route).
                      router.push("/onboarding/3");
                      return;
                    }
                    router.push("/settings");
                  }}
                  style={styles.planCta}
                >
                  <Text style={styles.planCtaText}>Continue setup</Text>
                </Pressable>
              </EnterUp>
            ) : null}

            <EnterUp delayMs={80} style={styles.visCard}>
              <View style={styles.visCopy}>
                <Text style={styles.visTitle}>Visible to employers</Text>
                <Text style={styles.visNote}>
                  {discoverable
                    ? "Verified employers can find you (opt-in)"
                    : "Hidden. Job discovery still works without this"}
                </Text>
              </View>
              <Switch
                accessibilityRole="switch"
                accessibilityLabel="Visible to employers"
                value={discoverable}
                disabled={privacyBusy || !accessToken}
                onValueChange={(v) => void onDiscoverabilityChange(v)}
                trackColor={{ false: theme.line, true: theme.jade }}
                ios_backgroundColor={theme.line}
              />
            </EnterUp>

            <EnterUp delayMs={100} style={styles.planCard}>
              <Text style={styles.sectionLabel}>Resume</Text>
              <Text style={styles.planName}>
                {me?.resume_ready || candidate?.resume_ready
                  ? "Master resume ready"
                  : "Resume required"}
              </Text>
              <Text style={styles.planMeta}>
                {me?.resume_ready || candidate?.resume_ready
                  ? "Employers can view and download the resume on your profile. Applications use this file."
                  : "Upload a file or build from a template before you prepare applications."}
              </Text>
              <Pressable
                accessibilityRole="button"
                onPress={() =>
                  router.push(
                    me?.resume_ready || candidate?.resume_ready ? "/resume" : "/resume/templates",
                  )
                }
                style={styles.planCta}
              >
                <Text style={styles.planCtaText}>
                  {me?.resume_ready || candidate?.resume_ready ? "Manage resume" : "Add your resume"}
                </Text>
              </Pressable>
            </EnterUp>

            <EnterUp delayMs={120} style={styles.planCard}>
              <Text style={styles.sectionLabel}>Plan</Text>
              <Text style={styles.planName}>
                {candidate?.free_launch ? "Free" : (humanEnum(plan) ?? "No active plan")}
              </Text>
              <Text style={styles.planMeta}>
                {plan || candidate?.free_launch
                  ? `${used} of ${cap} applications used today`
                  : "Subscribe to prepare applications"}
              </Text>
              {candidate?.free_launch ? null : (
              <Pressable
                accessibilityRole="button"
                onPress={() => router.push("/paywall")}
                style={styles.planCta}
              >
                <Text style={styles.planCtaText}>{plan ? "Change plan" : "See plans"}</Text>
              </Pressable>
              )}
            </EnterUp>

            <EnterUp delayMs={160} style={styles.factsSection}>
              <Text style={styles.sectionLabel}>What we know</Text>
              <View style={styles.factsCard}>
                <View style={styles.factRow}>
                  <View style={styles.factBody}>
                    <Text style={styles.factKey}>Email</Text>
                    <Text style={styles.factVal}>{me?.email || email || "Not set"}</Text>
                  </View>
                  <Text style={styles.factTag}>You said</Text>
                </View>
                <View style={[styles.factRow, styles.factRowLast]}>
                  <View style={styles.factBody}>
                    <Text style={styles.factKey}>Country</Text>
                    <Text style={styles.factVal}>{me?.country || country || "Not set"}</Text>
                  </View>
                  <Text style={styles.factTag}>You said</Text>
                </View>
              </View>
            </EnterUp>

          </>
        )}

        <Pressable
          accessibilityRole="button"
          onPress={() => router.push("/resume")}
          style={styles.linkCard}
        >
          <Text style={styles.linkTitle}>Resume manager</Text>
          <Text style={styles.linkBody}>View, download, upload, or rebuild from a template</Text>
        </Pressable>

        <Pressable
          accessibilityRole="button"
          onPress={() => router.push("/resume/intelligence")}
          style={styles.linkCard}
        >
          <Text style={styles.linkTitle}>Resume insights</Text>
          <Text style={styles.linkBody}>
            Resume Quality, demonstrated vs claimed skills, and review queue
          </Text>
        </Pressable>

        <Pressable
          accessibilityRole="button"
          onPress={() => router.push("/(tabs)/career")}
          style={styles.linkCard}
        >
          <Text style={styles.linkTitle}>AI Career coach</Text>
          <Text style={styles.linkBody}>Ask about roles, skills and next steps</Text>
        </Pressable>

        <Pressable
          accessibilityRole="button"
          onPress={() => router.push("/career-potential")}
          style={styles.linkCard}
        >
          <Text style={styles.linkTitle}>Career Potential</Text>
          <Text style={styles.linkBody}>
            Pathways, transferable skills, and development plans — not a hire score
          </Text>
        </Pressable>

        <Pressable
          accessibilityRole="button"
          onPress={() => router.push("/notifications")}
          style={styles.linkCard}
        >
          <Text style={styles.linkTitle}>Notifications</Text>
          <Text style={styles.linkBody}>Matches, replies, and reminders</Text>
        </Pressable>

        <Pressable
          accessibilityRole="button"
          onPress={() => router.push("/autonomous-apply")}
          style={styles.linkCard}
        >
          <Text style={styles.linkTitle}>Autonomous apply</Text>
          <Text style={styles.linkBody}>Consent, pause, revoke, and application queue</Text>
        </Pressable>

        <Pressable
          accessibilityRole="button"
          onPress={() => router.push("/settings")}
          style={styles.linkCard}
        >
          <Text style={styles.linkTitle}>Settings</Text>
          <Text style={styles.linkBody}>Account, privacy, export, and delete</Text>
        </Pressable>

        {accessToken ? (
          <Pressable
            accessibilityRole="button"
            onPress={() => void clearSession()}
            style={styles.signOut}
          >
            <Text style={styles.signOutText}>Sign out</Text>
          </Pressable>
        ) : (
          <Pressable
            accessibilityRole="button"
            onPress={() => router.push("/welcome")}
            style={styles.plusCard}
          >
            <Text style={styles.plusTitle}>Create account</Text>
            <Text style={styles.plusBody}>Finish onboarding to sync profile and applications.</Text>
          </Pressable>
        )}
      </ScrollView>
    </View>
  );
}

function makeStyles(theme: ThemeColors) {
  return StyleSheet.create({
  screen: { flex: 1, backgroundColor: theme.paper },
  header: {
    height: 56,
    paddingHorizontal: parseInt(space.screenX, 10),
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  title: {
    fontFamily: "SpaceGrotesk_700Bold",
    fontSize: 28,
    fontWeight: "700",
    letterSpacing: -0.72,
    color: theme.ink,
  },
  betaBanner: {
    marginHorizontal: parseInt(space.screenX, 10),
    marginBottom: 8,
    fontFamily: "Inter_400Regular",
    fontSize: fontSizes.small,
    lineHeight: 18,
    color: theme.muted,
    flexShrink: 0,
  },
  scroll: {
    paddingHorizontal: parseInt(space.screenX, 10),
    gap: 16,
  },
  stateBleed: { marginHorizontal: -parseInt(space.screenX, 10), flexShrink: 0 },
  identityCard: { gap: 16, flexShrink: 0 },
  identity: { flexDirection: "row", alignItems: "center", gap: 14 },
  badges: { flexDirection: "row", gap: 6, marginTop: 6, flexWrap: "wrap" },
  badge: { flexDirection: "row", alignItems: "center", gap: 4, height: 24, paddingHorizontal: 9, borderRadius: 12, backgroundColor: theme.divider },
  badgeOn: { backgroundColor: theme.ink },
  badgeText: { fontSize: 12, fontWeight: "600", color: theme.muted },
  badgeTextOn: { color: theme.surface },
  avatar: {
    width: 72,
    height: 72,
    borderRadius: radii.tag,
    backgroundColor: theme["tint-green"],
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: {
    fontFamily: "SpaceGrotesk_700Bold",
    fontSize: fontSizes.heading,
    fontWeight: "700",
    color: theme["on-tint-green"],
  },
  identityText: { flex: 1, gap: 4 },
  name: {
    fontFamily: "SpaceGrotesk_600SemiBold",
    fontSize: fontSizes.heading,
    fontWeight: "600",
    color: theme.ink,
  },
  meta: { fontSize: fontSizes.small, color: theme.muted },
  visCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 16,
    borderRadius: radii.button,
    backgroundColor: theme.surface,
    flexShrink: 0,
  },
  visCopy: { flex: 1, gap: 4 },
  visTitle: { fontSize: fontSizes.body, fontWeight: "600", color: theme.ink },
  visNote: { fontSize: fontSizes.small, color: theme.muted, lineHeight: 19 },
  activationCard: {
    padding: 16,
    borderRadius: radii.button,
    backgroundColor: theme.surface,
    borderWidth: 1,
    borderColor: theme.line,
    gap: 6,
    flexShrink: 0,
  },
  planCard: {
    padding: 16,
    borderRadius: radii.button,
    backgroundColor: theme.surface,
    gap: 6,
    flexShrink: 0,
  },
  sectionLabel: {
    fontSize: fontSizes.label,
    fontWeight: "600",
    letterSpacing: 0.96,
    textTransform: "uppercase",
    color: theme.muted,
  },
  planName: { fontSize: fontSizes.heading, fontWeight: "600", color: theme.ink },
  planMeta: { fontSize: fontSizes.small, color: theme.muted },
  planCta: { marginTop: 8, minHeight: 44, justifyContent: "center" },
  planCtaText: { fontSize: fontSizes.body, fontWeight: "600", color: theme.jade },
  factsSection: { gap: 8, flexShrink: 0 },
  factsCard: {
    borderRadius: radii.button,
    backgroundColor: theme.surface,
    overflow: "hidden",
  },
  factRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: theme.line,
  },
  factRowLast: { borderBottomWidth: 0 },
  factBody: { flex: 1, gap: 2 },
  factKey: { fontSize: fontSizes.label, color: theme.muted },
  factVal: { fontSize: fontSizes.body, fontWeight: "500", color: theme.ink },
  factTag: {
    fontSize: fontSizes.label,
    fontWeight: "600",
    color: theme["on-tint-green"],
    backgroundColor: theme["tint-green"],
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: radii.tag,
  },
  linkCard: {
    padding: 16,
    borderRadius: radii.button,
    backgroundColor: theme.surface,
    gap: 4,
    flexShrink: 0,
  },
  linkTitle: { fontSize: fontSizes.body, fontWeight: "600", color: theme.ink },
  linkBody: { fontSize: fontSizes.small, color: theme.muted },
  plusCard: {
    padding: 16,
    borderRadius: radii.card,
    backgroundColor: theme.surfaceElevated,
    borderWidth: 1,
    borderColor: theme.line,
    minHeight: 44,
    gap: 6,
    flexShrink: 0,
  },
  plusTitle: { fontSize: fontSizes.lead, fontWeight: "600", color: theme.ink },
  plusBody: { fontSize: fontSizes.body, color: theme.muted, lineHeight: 20 },
  signOut: {
    minHeight: 44,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 8,
  },
  signOutText: { fontSize: fontSizes.body, fontWeight: "600", color: theme.danger },
});
}
