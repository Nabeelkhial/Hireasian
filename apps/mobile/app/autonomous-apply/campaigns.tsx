import { userFacingApiError } from "@/lib/apiErrors";
import { DataState } from "@/components/ui/DataState";
import { joinMeta, postedAge } from "@/lib/jobs/format";
import {
  createCampaign,
  fetchCampaigns,
  pauseCampaign,
  resumeCampaign,
  type Campaign,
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
  Switch,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { fontSizes, radii } from "@/lib/theme/type";

const SECTION = parseInt(space.section, 10);
const SCREEN_X = parseInt(space.screenX, 10);
const CARD = parseInt(space.card, 10);

const pausedLabel = (iso: string | null | undefined) => {
  const age = postedAge(iso);
  return age ? (age === "Today" ? "Paused today" : `Paused ${age} ago`) : "Paused";
};

export default function AutonomousCampaignsScreen() {
  const colors = useThemeColors();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const accessToken = useSessionStore((s) => s.accessToken);
  const [items, setItems] = useState<Campaign[]>([]);
  const [name, setName] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!accessToken) {
      setItems([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await fetchCampaigns();
      setItems(res.data || []);
    } catch (e) {
      setError(userFacingApiError(e, "Couldn't load campaigns"));
    } finally {
      setLoading(false);
    }
  }, [accessToken]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  const onCreate = async () => {
    const trimmed = name.trim();
    if (!trimmed) {
      Alert.alert("Name required", "Give this campaign a short label.");
      return;
    }
    setBusy(true);
    try {
      await createCampaign({ name: trimmed });
      setName("");
      await load();
    } catch (e) {
      Alert.alert("Couldn't create", userFacingApiError(e, "Try again"));
    } finally {
      setBusy(false);
    }
  };

  const onToggle = async (id: string, on: boolean) => {
    setBusy(true);
    try {
      await (on ? resumeCampaign(id) : pauseCampaign(id));
      await load();
    } catch (e) {
      Alert.alert(on ? "Couldn't resume" : "Couldn't pause", userFacingApiError(e, "Try again"));
    } finally {
      setBusy(false);
    }
  };

  if (!accessToken) {
    return (
      <View style={[styles.root, { paddingTop: insets.top + SECTION }]}>
        <DataState
          kind="empty"
          title="Campaigns"
          body="Sign in to manage autonomous apply campaigns."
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
        gap: CARD,
      }}
    >
      <Pressable onPress={() => router.back()} accessibilityRole="button" accessibilityLabel="Back" style={styles.backHit}>
        <Text style={styles.back}>Back</Text>
      </Pressable>
      <Text style={styles.title}>Campaigns</Text>
      <Text style={styles.body}>
        Saved filters and limits. Every job still has to pass your consent and country checks.
      </Text>

      {loading ? (
        <ActivityIndicator
          color={colors.jade}
          accessibilityRole="progressbar"
          accessibilityLabel="Loading campaigns"
        />
      ) : null}
      {!loading && error ? (
        <View style={styles.bleed}>
          <DataState
            kind="error"
            title="Couldn’t load campaigns"
            body={error}
            actionLabel="Retry"
            onAction={() => void load()}
          />
        </View>
      ) : null}

      <View style={styles.card}>
        <Text style={styles.label}>New campaign</Text>
        <TextInput
          style={styles.input}
          placeholder="e.g. Remote SG product roles"
          placeholderTextColor={colors.muted}
          value={name}
          onChangeText={setName}
          editable={!busy}
          accessibilityLabel="Campaign name"
        />
        <Pressable
          style={styles.btnPrimary}
          disabled={busy}
          onPress={() => void onCreate()}
          accessibilityRole="button"
        >
          <Text style={styles.btnPrimaryText}>Create campaign</Text>
        </Pressable>
      </View>

      {!loading && !error && items.length === 0 ? (
        <View style={styles.bleed}>
          <DataState
            kind="empty"
            title="No campaigns yet"
            body="Campaigns are named labels for now and don't apply on their own. Auto-apply runs on jobs you swipe right on."
          />
        </View>
      ) : null}

      {/* Neo Financial "Automations" pattern: one row per rule, live switch on the right. */}
      {items.length ? (
        <View style={styles.card}>
          {items.map((c, i) => (
            <View key={c.id} style={[styles.ruleRow, i > 0 && styles.ruleDivider]}>
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={styles.value}>{c.name}</Text>
                <Text style={styles.meta}>
                  {joinMeta(
                    c.status === "active" ? "Running" : pausedLabel(c.paused_at),
                    `${c.daily_limit}/day`,
                    `${c.monthly_limit}/month`,
                  )}
                </Text>
              </View>
              <Switch
                accessibilityLabel={`${c.name} ${c.status === "active" ? "running" : "paused"}`}
                value={c.status === "active"}
                disabled={busy}
                onValueChange={(on) => void onToggle(c.id, on)}
                trackColor={{ false: colors.line, true: colors.jade }}
              />
            </View>
          ))}
        </View>
      ) : null}
    </ScrollView>
  );
}

const makeStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    ruleRow: { flexDirection: "row", alignItems: "center", gap: 12, minHeight: 56 },
    ruleDivider: { borderTopWidth: 1, borderTopColor: colors.divider, paddingTop: 12 },
  root: { flex: 1, backgroundColor: colors.paper },
  backHit: { minHeight: 44, justifyContent: "center" },
  back: { fontSize: fontSizes.body, color: colors.jade, fontWeight: "600" },
  title: {
    fontFamily: "SpaceGrotesk_700Bold",
    fontSize: fontSizes.title,
    color: colors.ink,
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
  link: { color: colors.jade, fontWeight: "600", marginTop: 8 },
  bleed: { marginHorizontal: -SCREEN_X },
  input: {
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radii.button,
    minHeight: 48,
    paddingHorizontal: 12,
    fontSize: fontSizes.body,
    color: colors.ink,
    backgroundColor: colors.paper,
  },
  btnPrimary: {
    backgroundColor: colors.ink,
    borderRadius: radii.button,
    minHeight: 48,
    alignItems: "center",
    justifyContent: "center",
  },
  btnPrimaryText: { color: colors.paper, fontWeight: "700", fontSize: fontSizes.body },
});