import {
  createCampaign,
  fetchCampaigns,
  pauseCampaign,
  type Campaign,
} from "@/lib/autonomous-apply/api";
import { useSessionStore } from "@/stores/session";
import { colors, fontSize, radius, space } from "@hireasian/tokens";
import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

export default function AutonomousCampaignsScreen() {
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
      setError(e instanceof Error ? e.message : "Couldn't load campaigns");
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
      Alert.alert("Couldn't create", e instanceof Error ? e.message : "Try again");
    } finally {
      setBusy(false);
    }
  };

  const onPause = async (id: string) => {
    setBusy(true);
    try {
      await pauseCampaign(id);
      await load();
    } catch (e) {
      Alert.alert("Couldn't pause", e instanceof Error ? e.message : "Try again");
    } finally {
      setBusy(false);
    }
  };

  if (!accessToken) {
    return (
      <View style={[styles.root, { paddingTop: insets.top + space.section, paddingHorizontal: space.screenX }]}>
        <Text style={styles.title}>Campaigns</Text>
        <Text style={styles.body}>Sign in to manage autonomous apply campaigns.</Text>
      </View>
    );
  }

  return (
    <ScrollView
      style={styles.root}
      contentContainerStyle={{
        paddingTop: insets.top + space.section,
        paddingBottom: insets.bottom + space.section,
        paddingHorizontal: space.screenX,
        gap: space.card,
      }}
    >
      <Pressable onPress={() => router.back()} accessibilityRole="button">
        <Text style={styles.back}>Back</Text>
      </Pressable>
      <Text style={styles.title}>Campaigns</Text>
      <Text style={styles.body}>
        Stored filters and limits only — job selection still respects consent and authorized channels.
      </Text>

      {loading ? <ActivityIndicator color={colors.jade} /> : null}
      {error ? (
        <View style={styles.card}>
          <Text style={styles.error}>{error}</Text>
          <Pressable onPress={() => void load()}>
            <Text style={styles.link}>Retry</Text>
          </Pressable>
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

      {items.map((c) => (
        <View key={c.id} style={styles.card}>
          <Text style={styles.value}>{c.name}</Text>
          <Text style={styles.meta}>
            Status: {c.status}
            {c.paused_at ? ` · paused ${new Date(c.paused_at).toLocaleDateString()}` : ""}
          </Text>
          <Text style={styles.meta}>
            Limits: {c.daily_limit}/day · {c.monthly_limit}/month
          </Text>
          {c.status === "active" ? (
            <Pressable
              style={styles.btnSecondary}
              disabled={busy}
              onPress={() => void onPause(c.id)}
              accessibilityRole="button"
            >
              <Text style={styles.btnSecondaryText}>Pause campaign</Text>
            </Pressable>
          ) : null}
        </View>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.paper },
  back: { fontSize: parseInt(fontSize.body, 10), color: colors.jade, fontWeight: "600" },
  title: {
    fontFamily: "SpaceGrotesk_700Bold",
    fontSize: parseInt(fontSize.title, 10),
    color: colors.ink,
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
  link: { color: colors.jade, fontWeight: "600", marginTop: 8 },
  input: {
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: parseInt(radius.button, 10),
    minHeight: 48,
    paddingHorizontal: 12,
    fontSize: parseInt(fontSize.body, 10),
    color: colors.ink,
    backgroundColor: colors.paper,
  },
  btnPrimary: {
    backgroundColor: colors.ink,
    borderRadius: parseInt(radius.button, 10),
    minHeight: 48,
    alignItems: "center",
    justifyContent: "center",
  },
  btnPrimaryText: { color: colors.paper, fontWeight: "700", fontSize: parseInt(fontSize.body, 10) },
  btnSecondary: {
    marginTop: 4,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: parseInt(radius.button, 10),
    minHeight: 44,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.surface,
  },
  btnSecondaryText: { color: colors.ink, fontWeight: "600", fontSize: parseInt(fontSize.body, 10) },
});