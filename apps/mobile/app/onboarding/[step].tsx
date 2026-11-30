import { Button } from "@/components/ui/Button";
import { COUNTRY_OPTIONS } from "@/lib/onboarding/countries";
import { basicsContinueLabel } from "@/lib/onboarding/validation";
import { useOnboardingStore } from "@/stores/onboarding";
import { colors, fontSize, radius, space } from "@hireasian/tokens";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useMemo } from "react";
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
  type TextInputProps,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

const SECTIONS = ["Account", "Resume", "Goals", "Preferences", "Privacy"] as const;

function segmentWidths(stepNo: number): string[] {
  // 5 segments covering steps 1-12 roughly like design
  const filled = Math.min(5, Math.ceil((stepNo / 12) * 5));
  return [1, 2, 3, 4, 5].map((i) => (i < filled ? "100%" : i === filled ? "40%" : "0%"));
}

export default function OnboardingStepScreen() {
  const { step } = useLocalSearchParams<{ step: string }>();
  const stepNo = Math.max(1, Number(step) || 1);
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const store = useOnboardingStore();

  const section =
    stepNo <= 2
      ? SECTIONS[0]
      : stepNo <= 4
        ? SECTIONS[1]
        : stepNo <= 6
          ? SECTIONS[2]
          : stepNo <= 11
            ? SECTIONS[3]
            : SECTIONS[4];

  const continueLabel = useMemo(
    () =>
      basicsContinueLabel({
        first: store.first,
        last: store.last,
        email: store.email,
        country: store.country,
        consents: store.consents,
      }),
    [store.first, store.last, store.email, store.country, store.consents],
  );

  const goBack = () => {
    if (stepNo <= 1) router.replace("/welcome");
    else router.push(`/onboarding/${stepNo - 1}`);
  };

  const goNext = () => {
    if (stepNo === 1 && continueLabel) return;
    if (stepNo === 2 && !store.resumePath) return;
    if (stepNo >= 2) {
      router.replace("/(tabs)/discover");
      return;
    }
    router.push(`/onboarding/${stepNo + 1}`);
  };

  const segs = segmentWidths(stepNo);

  return (
    <View style={[styles.screen, { paddingTop: insets.top + 8 }]}>
      <View style={styles.header}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Back"
          onPress={goBack}
          style={styles.backBtn}
        >
          <Text style={styles.backChevron}>‹</Text>
        </Pressable>
        <View style={{ flex: 1 }}>
          <Text style={styles.sectionLabel}>{section}</Text>
          <Text style={styles.stepMeta}>Step {stepNo} of 12</Text>
        </View>
      </View>

      <View
        accessibilityRole="progressbar"
        accessibilityLabel="Onboarding progress"
        accessibilityValue={{ min: 0, max: 12, now: stepNo }}
        style={styles.progress}
      >
        {segs.map((w, i) => (
          <View key={i} style={styles.segTrack}>
            <View style={[styles.segFill, { width: w as `${number}%` }]} />
          </View>
        ))}
      </View>

      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={styles.main}
        keyboardShouldPersistTaps="handled"
      >
        {stepNo === 1 ? (
          <>
            <Text style={styles.title}>First, the basics</Text>
            <View style={styles.row2}>
              <Field
                label="First name"
                value={store.first}
                onChangeText={store.setFirst}
                autoComplete="given-name"
              />
              <Field
                label="Last name"
                value={store.last}
                onChangeText={store.setLast}
                autoComplete="family-name"
              />
            </View>
            <Field
              label="Email"
              value={store.email}
              onChangeText={store.setEmail}
              autoComplete="email"
              keyboardType="email-address"
              autoCapitalize="none"
              error={
                store.email.length > 0 && continueLabel === "Add a valid email to continue"
                  ? "Enter an email like name@example.com"
                  : undefined
              }
            />
            <Text style={styles.fieldLabel}>Country you live in</Text>
            <View style={styles.countryGrid}>
              {COUNTRY_OPTIONS.map((c) => {
                const active = store.country === c;
                return (
                  <Pressable
                    key={c}
                    accessibilityRole="button"
                    accessibilityState={{ selected: active }}
                    onPress={() => store.setCountry(c)}
                    style={[styles.countryChip, active && styles.countryChipActive]}
                  >
                    <Text
                      style={[
                        styles.countryChipText,
                        active && styles.countryChipTextActive,
                      ]}
                    >
                      {c}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
            <Field
              label="Phone (optional)"
              value={store.phone}
              onChangeText={store.setPhone}
              keyboardType="phone-pad"
              hint="Never shown to employers unless you share it."
            />
            <View style={styles.consentRow}>
              <Switch
                accessibilityLabel="Accept required consents"
                value={store.consents}
                onValueChange={store.setConsents}
                trackColor={{ false: colors.line, true: colors.jade }}
              />
              <Text style={styles.consentText}>
                I agree to the Terms and Privacy Policy (required).
              </Text>
            </View>
          </>
        ) : null}

        {stepNo === 2 ? (
          <>
            <Text style={styles.title}>How should we start?</Text>
            <Text style={styles.sub}>
              Upload a resume for a faster profile, or answer a few questions.
            </Text>
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ selected: store.resumePath === "upload" }}
              onPress={() => store.setResumePath("upload")}
              style={[
                styles.choiceCard,
                store.resumePath === "upload" && styles.choiceCardActive,
              ]}
            >
              <Text style={styles.choiceTitle}>Upload resume</Text>
              <Text style={styles.choiceBody}>PDF or Word, up to 5 MB</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ selected: store.resumePath === "manual" }}
              onPress={() => store.setResumePath("manual")}
              style={[
                styles.choiceCard,
                store.resumePath === "manual" && styles.choiceCardActive,
              ]}
            >
              <Text style={styles.choiceTitle}>Answer questions</Text>
              <Text style={styles.choiceBody}>Build your profile step by step</Text>
            </Pressable>
            <Text style={styles.stubNote}>
              Resume parsing and the remaining questionnaire steps ship next — continue
              to Discover for now.
            </Text>
          </>
        ) : null}
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: insets.bottom + 12 }]}>
        <Button
          label={
            stepNo === 1
              ? continueLabel ?? "Continue"
              : store.resumePath
                ? "Continue to Discover"
                : "Choose how to start to continue"
          }
          disabled={
            stepNo === 1 ? Boolean(continueLabel) : !store.resumePath
          }
          onPress={goNext}
        />
      </View>
    </View>
  );
}

function Field({
  label,
  hint,
  error,
  ...input
}: {
  label: string;
  hint?: string;
  error?: string;
} & TextInputProps) {
  return (
    <View style={styles.field}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <TextInput
        placeholderTextColor={colors.muted}
        style={[styles.input, error ? styles.inputError : null]}
        {...input}
      />
      {error ? <Text style={styles.error}>{error}</Text> : null}
      {hint && !error ? <Text style={styles.hint}>{hint}</Text> : null}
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
    gap: 16,
  },
  backBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.surface,
    alignItems: "center",
    justifyContent: "center",
  },
  backChevron: {
    fontSize: 28,
    lineHeight: 32,
    color: colors.ink,
    marginTop: -2,
  },
  sectionLabel: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 12,
    letterSpacing: 1,
    textTransform: "uppercase",
    color: colors.jade,
    fontWeight: "600",
  },
  stepMeta: {
    fontFamily: "Inter_400Regular",
    fontSize: 13,
    color: colors.muted,
  },
  progress: {
    paddingHorizontal: parseInt(space.screenX, 10),
    flexDirection: "row",
    gap: 6,
    marginBottom: 8,
  },
  segTrack: {
    flex: 1,
    height: 5,
    borderRadius: 3,
    backgroundColor: colors.divider,
    overflow: "hidden",
  },
  segFill: {
    height: "100%",
    backgroundColor: colors.jade,
    borderRadius: 3,
  },
  main: {
    padding: parseInt(space.screenX, 10),
    gap: 16,
    paddingBottom: 24,
  },
  title: {
    fontFamily: "SpaceGrotesk_600SemiBold",
    fontSize: parseInt(fontSize.headline, 10),
    lineHeight: 33,
    fontWeight: "600",
    color: colors.ink,
  },
  sub: {
    fontFamily: "Inter_400Regular",
    fontSize: 15,
    lineHeight: 22,
    color: colors.muted,
    marginTop: -8,
  },
  row2: { flexDirection: "row", gap: 12 },
  field: { flex: 1, gap: 8 },
  fieldLabel: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 14,
    fontWeight: "600",
    color: colors.ink,
  },
  input: {
    height: 52,
    paddingHorizontal: 14,
    borderRadius: parseInt(radius.input, 10),
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.surface,
    fontFamily: "Inter_400Regular",
    fontSize: 15,
    color: colors.ink,
  },
  inputError: { borderColor: colors["on-tint-red"] },
  error: { fontSize: 12, color: colors["on-tint-red"] },
  hint: { fontSize: 12, color: colors.muted },
  countryGrid: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  countryChip: {
    paddingHorizontal: 12,
    height: 36,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.surface,
    justifyContent: "center",
  },
  countryChipActive: {
    borderColor: colors.jade,
    backgroundColor: colors["tint-green"],
  },
  countryChipText: { fontSize: 13, color: colors.ink },
  countryChipTextActive: { color: colors["jade-dark"], fontWeight: "600" },
  consentRow: { flexDirection: "row", alignItems: "center", gap: 12 },
  consentText: {
    flex: 1,
    fontFamily: "Inter_400Regular",
    fontSize: 14,
    color: colors.ink,
  },
  choiceCard: {
    padding: 16,
    borderRadius: parseInt(radius.card, 10),
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.surface,
    gap: 4,
  },
  choiceCardActive: {
    borderColor: colors.jade,
    backgroundColor: colors["tint-green"],
  },
  choiceTitle: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 16,
    fontWeight: "600",
    color: colors.ink,
  },
  choiceBody: { fontSize: 13, color: colors.muted },
  stubNote: { fontSize: 12, color: colors.muted, lineHeight: 18 },
  footer: {
    paddingHorizontal: parseInt(space.screenX, 10),
    paddingTop: 8,
  },
});
