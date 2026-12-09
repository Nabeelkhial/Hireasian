import { userFacingApiError } from "@/lib/apiErrors";
import { DataState } from "@/components/ui/DataState";
import { putConsent } from "@/lib/autonomous-apply/api";
import { consentChannels } from "@/lib/autonomous-apply/channels";
import { useSessionStore } from "@/stores/session";
import { useThemeColors, type ThemeColors } from "@/lib/theme/colors";
import { space } from "@hireasian/tokens";
import { useRouter } from "expo-router";
import { useMemo, useState } from "react";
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
import { fontSizes, radii } from "@/lib/theme/type";

const SECTION = parseInt(space.section, 10);
const SCREEN_X = parseInt(space.screenX, 10);
const CARD = parseInt(space.card, 10);

export default function AutonomousConsentScreen() {
  const colors = useThemeColors();
  const styles = useMemo(() => makeStyles(colors), [colors]);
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
        channels: consentChannels(browserAuto),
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
      Alert.alert("Couldn’t save consent", userFacingApiError(e, "Try again"));
    } finally {
      setBusy(false);
    }
  };

  if (!accessToken) {
    return (
      <View style={[styles.root, { paddingTop: insets.top + SECTION }]}>
        <DataState
          kind="empty"
          title="Sign in to continue"
          body="Autonomous apply consent is tied to your account. Assisted apply stays the default."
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
      keyboardShouldPersistTaps="handled"
    >
      <Pressable onPress={() => router.back()} accessibilityRole="button" accessibilityLabel="Back" style={styles.backHit}>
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
        <Text style={styles.item}>• Employer career sites (Greenhouse, Lever, Ashby) are off unless you turn them on below. Anything we can't complete stays in your list to finish yourself. We never mark it sent without the employer's confirmation.</Text>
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
        <Switch
          accessibilityLabel="Allow answer preparation from confirmed facts"
          value={answerGen}
          onValueChange={setAnswerGen}
          trackColor={{ false: colors.line, true: colors.jade }}
        />
      </View>
      <View style={styles.row}>
        <Text style={styles.rowLabel}>
          Also apply on employer career sites (Greenhouse, Lever, Ashby). We fill only your saved
          answers and stop at CAPTCHAs or unknown questions
        </Text>
        <Switch
          accessibilityLabel="Also apply on employer career sites (Greenhouse, Lever, Ashby)"
          value={browserAuto}
          onValueChange={setBrowserAuto}
          trackColor={{ false: colors.line, true: colors.jade }}
        />
      </View>
      <View style={styles.row}>
        <Text style={styles.rowLabel}>I understand and want to enable autonomous apply</Text>
        <Switch
          accessibilityLabel="I understand and want to enable autonomous apply"
          value={affirm}
          onValueChange={setAffirm}
          trackColor={{ false: colors.line, true: colors.jade }}
        />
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

const makeStyles = (colors: ThemeColors) =>
  StyleSheet.create({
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
    gap: 10,
  },
  item: { fontSize: fontSizes.body, color: colors.ink, lineHeight: 22 },
  label: { fontSize: fontSizes.small, color: colors.muted, fontWeight: "600", marginBottom: 8 },
  hint: {
    fontSize: fontSizes.small,
    color: colors.muted,
    lineHeight: 18,
    marginBottom: 8,
  },
  input: {
    minHeight: 88,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radii.input,
    padding: 12,
    fontSize: fontSizes.body,
    color: colors.ink,
    textAlignVertical: "top",
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    backgroundColor: colors.surface,
    borderRadius: radii.card,
    borderWidth: 1,
    borderColor: colors.line,
    padding: parseInt(space.card, 10),
  },
  rowLabel: { flex: 1, fontSize: fontSizes.body, color: colors.ink, lineHeight: 20 },
  btnPrimary: {
    backgroundColor: colors.ink,
    borderRadius: radii.button,
    minHeight: 52,
    alignItems: "center",
    justifyContent: "center",
  },
  btnDisabled: { opacity: 0.45 },
  btnPrimaryText: { color: colors.paper, fontWeight: "700", fontSize: fontSizes.body },
});
