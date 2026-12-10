import { userFacingApiError } from "@/lib/apiErrors";
import { DataState } from "@/components/ui/DataState";
import {
  fetchCapabilities,
  fetchConsent,
  pauseAutonomous,
  resumeAutonomous,
  revokeConsent,
  setPreferences,
  type ConsentState,
} from "@/lib/autonomous-apply/api";
import { useSessionStore } from "@/stores/session";
import { useThemeColors, type ThemeColors } from "@/lib/theme/colors";
import { space } from "@hireasian/tokens";
import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { fontSizes, radii } from "@/lib/theme/type";

const SECTION = parseInt(space.section, 10);
const SCREEN_X = parseInt(space.screenX, 10);
const CARD = parseInt(space.card, 10);

export default function AutonomousApplyHome() {
  const colors = useThemeColors();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const accessToken = useSessionStore((s) => s.accessToken);
  const [state, setState] = useState<ConsentState | null>(null);
  const [caps, setCaps] = useState<
    Array<{ adapter_id: string; provider: string; submission: boolean; notes?: string }>
  >([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!accessToken) {
      setState(null);
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const [consent, capabilities] = await Promise.all([fetchConsent(), fetchCapabilities()]);
      setState(consent);
      setCaps(capabilities.data || []);
    } catch (e) {
      setError(userFacingApiError(e, "Couldn’t load autonomous apply"));
    } finally {
      setLoading(false);
    }
  }, [accessToken]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  const mode = state?.application_mode || "assisted";
  const activeConsent = Boolean(state?.data?.active);
  const paused = Boolean(state?.paused);

  const switchAssisted = async () => {
    setBusy(true);
    try {
      await setPreferences("assisted");
      await load();
    } catch (e) {
      Alert.alert("Couldn’t update", userFacingApiError(e, "Try again"));
    } finally {
      setBusy(false);
    }
  };

  const onPause = async () => {
    setBusy(true);
    try {
      await pauseAutonomous();
      await load();
    } catch (e) {
      Alert.alert("Couldn’t pause", userFacingApiError(e, "Try again"));
    } finally {
      setBusy(false);
    }
  };

  const onResume = async () => {
    setBusy(true);
    try {
      await resumeAutonomous();
      await load();
    } catch (e) {
      Alert.alert("Couldn’t resume", userFacingApiError(e, "Try again"));
    } finally {
      setBusy(false);
    }
  };

  const onRevoke = () => {
    Alert.alert(
      "Revoke autonomous apply?",
      "New autonomous submissions will stop. Queued items that haven’t been sent will be cancelled. Applications already submitted to an employer cannot be undone.",
      [
        { text: "Keep", style: "cancel" },
        {
          text: "Revoke",
          style: "destructive",
          onPress: async () => {
            setBusy(true);
            try {
              await revokeConsent();
              await load();
            } catch (e) {
              Alert.alert("Couldn’t revoke", userFacingApiError(e, "Try again"));
            } finally {
              setBusy(false);
            }
          },
        },
      ],
    );
  };

  if (!accessToken) {
    return (
      <View style={[styles.root, { paddingTop: insets.top + SECTION }]}>
        <DataState
          kind="empty"
          title="Autonomous apply"
          body="Sign in to manage application automation. Assisted apply stays the default."
          actionLabel="Sign in"
          onAction={() => router.push("/welcome")}
          secondaryLabel="Back"
          onSecondary={() => router.back()}
        />
      </View>
    );
  }

  return (
    <ScrollView
      style={styles.root}
      contentContainerStyle={{
        paddingTop: insets.top + SECTION,
        paddingBottom: insets.bottom + SECTION,
        paddingHorizontal: SCREEN_X,
        gap: SECTION,
      }}
    >
      <Pressable onPress={() => router.back()} accessibilityRole="button" accessibilityLabel="Back" style={styles.backHit}>
        <Text style={styles.back}>Back</Text>
      </Pressable>
      <Text style={styles.title}>Autonomous apply</Text>
      <Text style={styles.body}>
        When you swipe right on a good match, we fill in the application for you. Where the
        employer's site allows it, we send it too. Otherwise it waits in Applied for you to finish.
      </Text>

      {loading ? (
        <ActivityIndicator
          color={colors.jade}
          accessibilityRole="progressbar"
          accessibilityLabel="Loading autonomous apply"
        />
      ) : null}
      {!loading && error ? (
        <View style={styles.bleed}>
          <DataState
            kind="error"
            title="Couldn’t load autonomous apply"
            body={error}
            actionLabel="Retry"
            onAction={() => void load()}
          />
        </View>
      ) : null}

      {!loading && !error ? (
        <>
          <View style={styles.card}>
            <Text style={styles.label}>Current mode</Text>
            <Text style={styles.value}>{mode === "autonomous" ? (paused ? "Paused" : "On") : "Off"}</Text>
            <Text style={styles.meta}>
              {activeConsent ? "You've given consent" : "Consent not given yet"}
            </Text>
            {state?.data?.granted_at ? (
              <Text style={styles.meta}>Since {new Date(state.data.granted_at).toLocaleDateString()}</Text>
            ) : null}
            {state?.data ? (
              <Text style={styles.meta}>
                Up to {state.data.daily_limit} a day, {state.data.monthly_limit} a month
              </Text>
            ) : null}
          </View>

          <View style={styles.card}>
            <Text style={styles.label}>What it does</Text>
            <Text style={styles.body}>
              Uses your approved resume and answers to apply to jobs you swipe right on, only when the
              role is open to your country and fits your settings.
            </Text>
            <Text style={[styles.label, { marginTop: CARD }]}>What it never does</Text>
            <Text style={styles.body}>
              Solve CAPTCHAs, invent experience or work authorisation, or mark something sent without
              the employer's confirmation. If a site asks for a CAPTCHA, it comes back to you.
            </Text>
          </View>

          <View style={styles.card}>
            <Text style={styles.label}>Where it can send</Text>
            {caps.length === 0 ? (
              <Text style={styles.meta}>Couldn’t load this list.</Text>
            ) : (
              caps.map((c) => (
                <Text key={c.adapter_id} style={styles.meta}>
                  {c.provider}: {c.submission ? "sends for you" : "we fill it, you finish"}
                </Text>
              ))
            )}
          </View>

          {mode !== "autonomous" || !activeConsent ? (
            <Pressable
              style={styles.btnPrimary}
              disabled={busy}
              onPress={() => router.push("/autonomous-apply/consent")}
              accessibilityRole="button"
            >
              <Text style={styles.btnPrimaryText}>Review and turn on</Text>
            </Pressable>
          ) : (
            <>
              {paused ? (
                <Pressable accessibilityRole="button" style={styles.btnPrimary} disabled={busy} onPress={() => void onResume()}>
                  <Text style={styles.btnPrimaryText}>Resume</Text>
                </Pressable>
              ) : (
                <Pressable accessibilityRole="button" style={styles.btnSecondary} disabled={busy} onPress={() => void onPause()}>
                  <Text style={styles.btnSecondaryText}>Pause</Text>
                </Pressable>
              )}
              <Pressable accessibilityRole="button"
                style={styles.btnSecondary}
                onPress={() => router.push("/autonomous-apply/queue")}
              >
                <Text style={styles.btnSecondaryText}>See what's queued</Text>
              </Pressable>
              <Pressable accessibilityRole="button"
                style={styles.btnSecondary}
                onPress={() => router.push("/autonomous-apply/campaigns")}
              >
                <Text style={styles.btnSecondaryText}>Manage campaigns</Text>
              </Pressable>
              <Pressable accessibilityRole="button" style={styles.btnSecondary} disabled={busy} onPress={() => void switchAssisted()}>
                <Text style={styles.btnSecondaryText}>Turn off</Text>
              </Pressable>
              <Pressable accessibilityRole="button" style={styles.btnDanger} disabled={busy} onPress={onRevoke}>
                <Text style={styles.btnDangerText}>Revoke consent</Text>
              </Pressable>
            </>
          )}
        </>
      ) : null}
    </ScrollView>
  );
}

const makeStyles = (colors: ThemeColors) =>
  StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.paper },
  backHit: { minHeight: 44, justifyContent: "center" },
  back: { fontSize: fontSizes.body, color: colors.jade, fontWeight: "600" },
  title: {
    fontFamily: "SpaceGrotesk_700Bold",
    fontSize: fontSizes.title,
    color: colors.ink,
    letterSpacing: -0.5,
  },
  body: { fontSize: fontSizes.body, color: colors.muted, lineHeight: 22 },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radii.card,
    borderWidth: 1,
    borderColor: colors.line,
    padding: parseInt(space.card, 10),
    gap: 8,
  },
  label: { fontSize: fontSizes.small, color: colors.muted, fontWeight: "600" },
  value: { fontSize: fontSizes.lead, color: colors.ink, fontWeight: "700" },
  meta: { fontSize: fontSizes.small, color: colors.muted, lineHeight: 18 },
  error: { color: colors.danger, fontSize: fontSizes.body },
  bleed: { marginHorizontal: -SCREEN_X },
  btnPrimary: {
    backgroundColor: colors.ink,
    borderRadius: radii.button,
    minHeight: 52,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 20,
  },
  btnPrimaryText: { color: colors.paper, fontWeight: "700", fontSize: fontSizes.body },
  btnSecondary: {
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radii.button,
    minHeight: 48,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 20,
    backgroundColor: colors.surface,
  },
  btnSecondaryText: { color: colors.ink, fontWeight: "600", fontSize: fontSizes.body },
  btnDanger: {
    borderRadius: radii.button,
    minHeight: 48,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors["tint-red"],
  },
  btnDangerText: { color: colors["on-tint-red"], fontWeight: "700", fontSize: fontSizes.body },
});
