import { putConsent } from "@/lib/autonomous-apply/api";
import { useSessionStore } from "@/stores/session";
import { colors, fontSize, radius, space } from "@hireasian/tokens";
import { useRouter } from "expo-router";
import { useState } from "react";
import {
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

export default function AutonomousConsentScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const accessToken = useSessionStore((s) => s.accessToken);
  const [workAuth, setWorkAuth] = useState("");
  const [answerGen, setAnswerGen] = useState(false);
  const [browserAuto, setBrowserAuto] = useState(false);
  const [affirm, setAffirm] = useState(false);
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    if (!accessToken) {
      Alert.alert("Sign in required");
      return;
    }
    if (!affirm) {
      Alert.alert("Confirm consent", "Turn on the affirmation switch to continue.");
      return;
    }
    if (workAuth.trim().length < 3) {
      Alert.alert(
        "Work authorisation required",
        "Tell us your work authorisation in your own words. We never infer this.",
      );
      return;
    }
    setBusy(true);
    try {
      await putConsent({
        channels: ["hireasian_inplatform"],
        resume_and_profile_usage: true,
        permitted_job_categories: ["*"],
        permitted_locations: ["*"],
        salary_preferences: {},
        work_authorization_instructions: workAuth.trim(),
        daily_limit: 5,
        monthly_limit: 40,
        answer_generation_authorized: answerGen,
        browser_automation_authorized: browserAuto,
        enable_autonomous_mode: true,
      });
      Alert.alert("Autonomous apply enabled", "You can pause or revoke anytime.");
      router.replace("/autonomous-apply");
    } catch (e) {
      Alert.alert("Couldn’t save consent", e instanceof Error ? e.message : "Try again");
    } finally {
      setBusy(false);
    }
  };

  return (
    <ScrollView
      style={styles.root}
      contentContainerStyle={{
        paddingTop: insets.top + space.section,
        paddingBottom: insets.bottom + space.section,
        paddingHorizontal: space.screenX,
        gap: space.section,
      }}
      keyboardShouldPersistTaps="handled"
    >
      <Pressable onPress={() => router.back()}>
        <Text style={styles.back}>Back</Text>
      </Pressable>
      <Text style={styles.title}>Confirm autonomous apply</Text>
      <Text style={styles.body}>
        This is not buried in terms. Read each point before enabling.
      </Text>

      <View style={styles.card}>
        <Text style={styles.item}>• We may use your profile, preferences, and approved resume snapshot.</Text>
        <Text style={styles.item}>• We may submit only through channels you authorise (starting with HireAsian employer jobs).</Text>
        <Text style={styles.item}>• Job preferences and limits control selection; missing salary never counts as meeting a salary floor.</Text>
        <Text style={styles.item}>• Sensitive or unclear questions still need your review.</Text>
        <Text style={styles.item}>• You can pause or revoke anytime. Revocation cannot undo an application already accepted by an employer.</Text>
        <Text style={styles.item}>• External ATS (Greenhouse, Lever, …) stay blocked without employer credentials — we will not fake success.</Text>
      </View>

      <View style={styles.card}>
        <Text style={styles.label}>Work authorisation (required)</Text>
        <Text style={styles.hint}>
          Write this yourself. HireAsian never auto-answers or infers right-to-work from your profile.
        </Text>
        <TextInput
          style={styles.input}
          multiline
          placeholder="e.g. Authorised to work in Singapore; no sponsorship needed"
          placeholderTextColor={colors.muted}
          value={workAuth}
          onChangeText={setWorkAuth}
          accessibilityLabel="Work authorisation instructions"
        />
      </View>

      <View style={styles.row}>
        <Text style={styles.rowLabel}>Allow answer preparation from confirmed facts</Text>
        <Switch value={answerGen} onValueChange={setAnswerGen} />
      </View>
      <View style={styles.row}>
        <Text style={styles.rowLabel}>Allow browser automation if ever supported</Text>
        <Switch value={browserAuto} onValueChange={setBrowserAuto} />
      </View>
      <View style={styles.row}>
        <Text style={styles.rowLabel}>I understand and want to enable autonomous apply</Text>
        <Switch value={affirm} onValueChange={setAffirm} />
      </View>

      <Pressable
        style={[styles.btnPrimary, (!affirm || busy) && styles.btnDisabled]}
        disabled={!affirm || busy}
        onPress={() => void submit()}
        accessibilityRole="button"
      >
        <Text style={styles.btnPrimaryText}>
          {busy ? "Saving…" : "Enable autonomous apply"}
        </Text>
      </Pressable>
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
    gap: 10,
  },
  item: { fontSize: parseInt(fontSize.body, 10), color: colors.ink, lineHeight: 22 },
  label: { fontSize: parseInt(fontSize.small, 10), color: colors.muted, fontWeight: "600", marginBottom: 8 },
  hint: {
    fontSize: parseInt(fontSize.small, 10),
    color: colors.muted,
    lineHeight: 18,
    marginBottom: 8,
  },
  input: {
    minHeight: 88,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: parseInt(radius.input, 10),
    padding: 12,
    fontSize: parseInt(fontSize.body, 10),
    color: colors.ink,
    textAlignVertical: "top",
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    backgroundColor: colors.surface,
    borderRadius: parseInt(radius.card, 10),
    borderWidth: 1,
    borderColor: colors.line,
    padding: parseInt(space.card, 10),
  },
  rowLabel: { flex: 1, fontSize: parseInt(fontSize.body, 10), color: colors.ink, lineHeight: 20 },
  btnPrimary: {
    backgroundColor: colors.ink,
    borderRadius: parseInt(radius.button, 10),
    minHeight: 52,
    alignItems: "center",
    justifyContent: "center",
  },
  btnDisabled: { opacity: 0.45 },
  btnPrimaryText: { color: colors.paper, fontWeight: "700", fontSize: parseInt(fontSize.body, 10) },
});
