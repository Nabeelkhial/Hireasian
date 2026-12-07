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
import { fontSize, radius, space } from "@hireasian/tokens";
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
      setError(e instanceof Error ? e.message : "Couldn’t load autonomous apply");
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
      Alert.alert("Couldn’t update", e instanceof Error ? e.message : "Try again");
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
      Alert.alert("Couldn’t pause", e instanceof Error ? e.message : "Try again");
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
      Alert.alert("Couldn’t resume", e instanceof Error ? e.message : "Try again");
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
              Alert.alert("Couldn’t revoke", e instanceof Error ? e.message : "Try again");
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
        Assisted apply is the default. Autonomous apply only runs after you opt in, and only for
        jobs and channels HireAsian is authorised to submit to.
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
            <Text style={styles.value}>{mode === "autonomous" ? "Autonomous" : "Assisted"}</Text>
            <Text style={styles.meta}>
              Consent: {activeConsent ? "Active" : "Not granted"}
              {paused ? " · Paused" : ""}
            </Text>
            {state?.data?.granted_at ? (
              <Text style={styles.meta}>Granted {new Date(state.data.granted_at).toLocaleString()}</Text>
            ) : null}
            {state?.data ? (
              <Text style={styles.meta}>
                Limits: {state.data.daily_limit}/day · {state.data.monthly_limit}/month
              </Text>
            ) : null}
          </View>

          <View style={styles.card}>
            <Text style={styles.label}>What it does</Text>
            <Text style={styles.body}>
              For eligible HireAsian employer jobs (and other channels you explicitly authorise), we
              may prepare and submit using your approved resume snapshot and stated preferences.
            </Text>
            <Text style={[styles.body, { marginTop: CARD }]}>What it does not do</Text>
            <Text style={styles.body}>
              No CAPTCHA bypass, no invented work authorisation or experience, no silent success, and
              no submission to Greenhouse/Lever/etc. without employer credentials.
            </Text>
          </View>

          <View style={styles.card}>
            <Text style={styles.label}>Supported channels</Text>
            {caps.length === 0 ? (
              <Text style={styles.meta}>Couldn’t load capabilities.</Text>
            ) : (
              caps.map((c) => (
                <Text key={c.adapter_id} style={styles.meta}>
                  {c.provider}: {c.submission ? "submission available" : "not available for auto-submit"}
                  {c.notes ? ` — ${c.notes}` : ""}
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
              <Text style={styles.btnPrimaryText}>Review consent & enable</Text>
            </Pressable>
          ) : (
            <>
              {paused ? (
                <Pressable style={styles.btnPrimary} disabled={busy} onPress={() => void onResume()}>
                  <Text style={styles.btnPrimaryText}>Resume autonomous apply</Text>
                </Pressable>
              ) : (
                <Pressable style={styles.btnSecondary} disabled={busy} onPress={() => void onPause()}>
                  <Text style={styles.btnSecondaryText}>Pause all</Text>
                </Pressable>
              )}
              <Pressable
                style={styles.btnSecondary}
                onPress={() => router.push("/autonomous-apply/queue")}
              >
                <Text style={styles.btnSecondaryText}>View application queue</Text>
              </Pressable>
              <Pressable
                style={styles.btnSecondary}
                onPress={() => router.push("/autonomous-apply/campaigns")}
              >
                <Text style={styles.btnSecondaryText}>Manage campaigns</Text>
              </Pressable>
              <Pressable style={styles.btnSecondary} disabled={busy} onPress={() => void switchAssisted()}>
                <Text style={styles.btnSecondaryText}>Switch back to assisted</Text>
              </Pressable>
              <Pressable style={styles.btnDanger} disabled={busy} onPress={onRevoke}>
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
  back: { fontSize: parseInt(fontSize.body, 10), color: colors.jade, fontWeight: "600" },
  title: {
    fontFamily: "SpaceGrotesk_700Bold",
    fontSize: parseInt(fontSize.title, 10),
    color: colors.ink,
    letterSpacing: -0.5,
  },
  body: { fontSize: parseInt(fontSize.body, 10), color: colors.muted, lineHeight: 22 },
  card: {
    backgroundColor: colors.surface,
    borderRadius: parseInt(radius.card, 10),
    borderWidth: 1,
    borderColor: colors.line,
    padding: parseInt(space.card, 10),
    gap: 8,
  },
  label: { fontSize: parseInt(fontSize.small, 10), color: colors.muted, fontWeight: "600" },
  value: { fontSize: parseInt(fontSize.lead, 10), color: colors.ink, fontWeight: "700" },
  meta: { fontSize: parseInt(fontSize.small, 10), color: colors.muted, lineHeight: 18 },
  error: { color: colors.danger, fontSize: parseInt(fontSize.body, 10) },
  bleed: { marginHorizontal: -SCREEN_X },
  btnPrimary: {
    backgroundColor: colors.ink,
    borderRadius: parseInt(radius.button, 10),
    minHeight: 52,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 20,
  },
  btnPrimaryText: { color: colors.paper, fontWeight: "700", fontSize: parseInt(fontSize.body, 10) },
  btnSecondary: {
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: parseInt(radius.button, 10),
    minHeight: 48,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 20,
    backgroundColor: colors.surface,
  },
  btnSecondaryText: { color: colors.ink, fontWeight: "600", fontSize: parseInt(fontSize.body, 10) },
  btnDanger: {
    borderRadius: parseInt(radius.button, 10),
    minHeight: 48,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors["tint-red"],
  },
  btnDangerText: { color: colors["on-tint-red"], fontWeight: "700", fontSize: parseInt(fontSize.body, 10) },
});
