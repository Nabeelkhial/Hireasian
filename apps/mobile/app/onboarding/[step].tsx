import { PressScale } from "@/components/motion/PressScale";
import { CountryPicker } from "@/components/onboarding/CountryPicker";
import { OnboardingProgress } from "@/components/onboarding/OnboardingProgress";
import { PasswordField } from "@/components/auth/PasswordField";
import { Button } from "@/components/ui/Button";
import { apiPatch } from "@/lib/api";
import {
  candidateFromAuth,
  loginCandidate,
  registerCandidate,
} from "@/lib/auth/candidateAuth";
import {
  LOCATION_OPTIONS,
  MOMENTUM_TOTAL,
  ONBOARDING_STEPS,
  PRIVACY_TOGGLES,
  RIGHT_TO_WORK_OPTIONS,
  ROLE_OPTIONS,
  WORK_MODE_OPTIONS,
} from "@/lib/onboarding/steps";
import { basicsContinueLabel } from "@/lib/onboarding/validation";
import { useThemeColors, useThemedStyles, type ThemeColors } from "@/lib/theme/colors";
import { useOnboardingStore } from "@/stores/onboarding";
import { useSessionStore } from "@/stores/session";
import { space } from "@hireasian/tokens";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import {
  Alert,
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
import { fontSizes, radii } from "@/lib/theme/type";

const SECTIONS = ["Account", "Resume", "Preferences", "Activate"] as const;

export default function OnboardingStepScreen() {
  const { step } = useLocalSearchParams<{ step: string }>();
  const rawStep = Math.max(1, Number(step) || 1);
  const stepNo = Math.min(rawStep, MOMENTUM_TOTAL);
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const theme = useThemeColors();
  const styles = useThemedStyles(createOnboardingStyles);
  const store = useOnboardingStore();
  const setSession = useSessionStore((s) => s.setSession);
  const [finishing, setFinishing] = useState(false);

  useEffect(() => {
    if (rawStep > MOMENTUM_TOTAL) {
      router.replace(`/onboarding/${MOMENTUM_TOTAL}`);
    }
  }, [rawStep, router]);

  const section = SECTIONS[Math.min(stepNo, MOMENTUM_TOTAL) - 1] ?? SECTIONS[0];

  const later = ONBOARDING_STEPS[stepNo];

  const continueLabel = useMemo(
    () =>
      basicsContinueLabel({
        first: store.first,
        last: store.last,
        email: store.email,
        password: store.password,
        country: store.country,
        consents: store.consents,
        authMode: store.authMode,
      }),
    [
      store.first,
      store.last,
      store.email,
      store.password,
      store.country,
      store.consents,
      store.authMode,
    ],
  );

  const goBack = () => {
    if (stepNo <= 1) router.replace("/welcome");
    else router.push(`/onboarding/${stepNo - 1}?dir=back`);
  };

  const finishOnboarding = async () => {
    if (finishing) return;
    setFinishing(true);
    try {
      const email = store.email.trim().toLowerCase();
      const password = store.password;
      const authInput = {
        email,
        password,
        first: store.first.trim(),
        last: store.last.trim(),
      };
      const result =
        store.authMode === "create"
          ? await registerCandidate(authInput)
          : await loginCandidate(authInput);
      if (result.kind === "employer") {
        router.replace("/employer-web");
        return;
      }
      if (result.kind === "error") {
        if (store.authMode === "create" && result.status === 409) {
          Alert.alert(
            "Email already registered",
            "This email already has an account. Switch to Sign in on step 1 or log in from the welcome screen.",
          );
          return;
        }
        throw new Error(result.message);
      }
      const auth = result.auth;
      const sessionCandidate = candidateFromAuth(auth, {
        first: store.first.trim(),
        last: store.last.trim(),
      });
      await setSession(auth.access_token, sessionCandidate, auth.refresh_token);
      await apiPatch("/api/v1/auth/me", {
        first: store.first.trim(),
        last: store.last.trim(),
        country: store.country,
        phone: store.phone,
        profile: {
          roles: store.roles,
          locations: store.locations,
          workModes: store.workModes,
          industries: store.industries,
          skills: store.skills,
          spokenLanguages: store.spokenLanguages,
          seniority: store.seniority,
          salaryBand: store.salaryBand,
          careerStage: store.careerStage,
          lookingStatus: store.lookingStatus,
          nextGoal: store.nextGoal,
          noticePeriod: store.noticePeriod,
          englishLevel: store.englishLevel,
          // rightToWork stays private — never sent into ranking profile
        },
      });
      // Resume is mandatory — never skip to paywall without a ready resume.
      if (store.resumePath === "upload") {
        router.replace("/resume/review");
      } else {
        router.replace("/resume/templates");
      }
    } catch (e) {
      if (e instanceof Error && e.message === "EMPLOYER_TOKEN_ON_MOBILE") {
        router.replace("/employer-web");
        return;
      }
      Alert.alert(
        store.authMode === "create" ? "Couldn’t create account" : "Couldn’t sign in",
        e instanceof Error ? e.message : "Check the API is running, then try again.",
      );
    } finally {
      setFinishing(false);
    }
  };

  const goNext = () => {
    if (stepNo === 1 && continueLabel) return;
    if (stepNo === 2 && !store.resumePath) return;
    if (stepNo >= MOMENTUM_TOTAL) {
      void finishOnboarding();
      return;
    }
    router.push(`/onboarding/${stepNo + 1}`);
  };

  const skip = () => {
    // Never skip resume gate or final activate — only optional prefs.
    if (stepNo !== 3) return;
    router.push(`/onboarding/${stepNo + 1}`);
  };

  return (
    <View
      style={[
        styles.screen,
        { paddingTop: insets.top + 8, backgroundColor: theme.paper },
      ]}
    >
      <View style={styles.header}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Back"
          onPress={goBack}
          style={[
            styles.backBtn,
            { borderColor: theme.line, backgroundColor: theme.surface },
          ]}
        >
          <Text style={[styles.backChevron, { color: theme.ink }]}>‹</Text>
        </Pressable>
        <View style={{ flex: 1 }}>
          <Text style={[styles.stepMeta, { color: theme.muted }]}>
            {section} · {stepNo} of {MOMENTUM_TOTAL}
          </Text>
        </View>
        {stepNo === 3 ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Skip for now"
            onPress={skip}
            style={styles.skipBtn}
          >
            <Text style={styles.skipText}>Skip</Text>
          </Pressable>
        ) : null}
      </View>

      <OnboardingProgress stepNo={stepNo} totalSteps={MOMENTUM_TOTAL} />

      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={styles.main}
        keyboardShouldPersistTaps="handled"
      >
        {stepNo === 1 ? (
          <>
            <Text style={styles.title}>What should we call you?</Text>
            <Text style={styles.sub}>
              Name is for you, not for ranking. We never score photo, age, or nationality.
            </Text>
            <View style={styles.row2}>
              <Field
                label="First name"
                testID="onboarding-first"
                value={store.first}
                onChangeText={store.setFirst}
                autoComplete="given-name"
              />
              <Field
                label="Last name"
                testID="onboarding-last"
                value={store.last}
                onChangeText={store.setLast}
                autoComplete="family-name"
              />
            </View>
            <Field
              label="Email"
              testID="onboarding-email"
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
            <Text style={styles.fieldLabel}>Account</Text>
            <View style={styles.chipWrap}>
              {(
                [
                  ["create", "Create account"],
                  ["signin", "Sign in"],
                ] as const
              ).map(([mode, label]) => {
                const active = store.authMode === mode;
                return (
                  <Pressable
                    key={mode}
                    accessibilityRole="button"
                    accessibilityState={{ selected: active }}
                    onPress={() => store.setAuthMode(mode)}
                    style={[styles.optionChip, active && styles.optionChipActive]}
                  >
                    <Text
                      style={[
                        styles.optionChipText,
                        active && styles.optionChipTextActive,
                      ]}
                    >
                      {label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
            <PasswordField
              label="Password"
              testID="onboarding-password"
              value={store.password}
              onChangeText={store.setPassword}
              showStrength={store.authMode === "create"}
              placeholder={
                store.authMode === "create" ? "At least 8 characters" : "Your password"
              }
            />
            {store.authMode === "signin" ? (
              <Pressable
                accessibilityRole="link"
                onPress={() => router.push("/forgot-password")}
                style={styles.forgotInline}
              >
                <Text style={[styles.forgotInlineText, { color: theme.jade }]}>
                  Forgot password?
                </Text>
              </Pressable>
            ) : null}
            <Text style={styles.fieldLabel}>Country you live in</Text>
            <Text style={styles.hint}>
              Global list — search any country worldwide.
            </Text>
            <CountryPicker value={store.country} onChange={store.setCountry} />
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
                trackColor={{ false: theme.line, true: theme.jade }}
              />
              <Text style={styles.consentText}>
                I agree to the Terms and Privacy Policy, and OpenJobClaw may use my
                resume and answers to match me with jobs. I can delete them any time.
              </Text>
            </View>
          </>
        ) : null}

        {stepNo === 2 ? (
          <>
            <Text style={styles.title}>How should we start?</Text>
            <Text style={styles.sub}>A resume is required. You confirm every fact before anyone sees it.</Text>
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ selected: store.resumePath === "upload" }}
              onPress={() => store.setResumePath("upload")}
              style={[
                styles.choiceCard,
                store.resumePath === "upload" && styles.choiceCardActive,
              ]}
            >
              <Text style={styles.choiceKicker}>Recommended</Text>
              <Text style={styles.choiceTitle}>Upload resume</Text>
              <Text style={styles.choiceBody}>
                PDF or Word, up to 10 MB. We’ll extract facts for you to confirm.
              </Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ selected: store.resumePath === "template" }}
              onPress={() => store.setResumePath("template")}
              style={[
                styles.choiceCard,
                store.resumePath === "template" && styles.choiceCardActive,
              ]}
            >
              <Text style={styles.choiceTitle}>Build with a template</Text>
              <Text style={styles.choiceBody}>
                No file yet? Pick a template and fill your experience — required for applications.
              </Text>
            </Pressable>
          </>
        ) : null}

        {later?.kind === "preferences-bundle" ? (
          <>
            <Text style={styles.title}>{later.title}</Text>
            <Text style={styles.sub}>{later.sub}</Text>

            <Text style={styles.bundleLabel}>Target roles</Text>
            <View style={styles.chipWrap}>
              {ROLE_OPTIONS.map((opt) => {
                const active = store.roles.includes(opt);
                return (
                  <PressScale
                    key={opt}
                    accessibilityRole="button"
                    accessibilityState={{ selected: active }}
                    onPress={() => store.toggleChip("roles", opt, true)}
                    style={[styles.optionChip, active && styles.optionChipActive]}
                  >
                    <Text
                      style={[
                        styles.optionChipText,
                        active && styles.optionChipTextActive,
                      ]}
                    >
                      {opt}
                    </Text>
                  </PressScale>
                );
              })}
            </View>

            <Text style={styles.bundleLabel}>Work style</Text>
            <View style={styles.chipWrap}>
              {WORK_MODE_OPTIONS.map((opt) => {
                const active = store.workModes.includes(opt);
                return (
                  <PressScale
                    key={opt}
                    accessibilityRole="button"
                    accessibilityState={{ selected: active }}
                    onPress={() => store.toggleChip("workModes", opt, true)}
                    style={[styles.optionChip, active && styles.optionChipActive]}
                  >
                    <Text
                      style={[
                        styles.optionChipText,
                        active && styles.optionChipTextActive,
                      ]}
                    >
                      {opt}
                    </Text>
                  </PressScale>
                );
              })}
            </View>

            <Text style={styles.bundleLabel}>Cities & markets</Text>
            <View style={styles.chipWrap}>
              {LOCATION_OPTIONS.map((opt) => {
                const active = store.locations.includes(opt);
                return (
                  <PressScale
                    key={opt}
                    accessibilityRole="button"
                    accessibilityState={{ selected: active }}
                    onPress={() => store.toggleChip("locations", opt, true)}
                    style={[styles.optionChip, active && styles.optionChipActive]}
                  >
                    <Text
                      style={[
                        styles.optionChipText,
                        active && styles.optionChipTextActive,
                      ]}
                    >
                      {opt}
                    </Text>
                  </PressScale>
                );
              })}
            </View>

            <Text style={styles.bundleLabel}>Right to work (optional)</Text>
            <Text style={styles.hint}>
              Answer yourself — OpenJobClaw never auto-fills or infers this.
            </Text>
            <View style={styles.choiceStack}>
              {RIGHT_TO_WORK_OPTIONS.map((opt) => {
                const active = store.rightToWork === opt;
                return (
                  <PressScale
                    key={opt}
                    accessibilityRole="button"
                    accessibilityState={{ selected: active }}
                    onPress={() => store.setSingle("rightToWork", opt)}
                    style={[styles.choiceRow, active && styles.choiceRowActive]}
                  >
                    <Text
                      style={[
                        styles.choiceRowText,
                        active && styles.choiceRowTextActive,
                      ]}
                    >
                      {opt}
                    </Text>
                    <Text style={styles.choiceMark}>{active ? "✓" : ""}</Text>
                  </PressScale>
                );
              })}
            </View>
          </>
        ) : null}

        {later?.kind === "summary" ? (
          <>
            <Text style={styles.title}>{later.title}</Text>
            <Text style={styles.sub}>{later.sub}</Text>
            <View style={styles.summaryCard}>
              <Text style={styles.summaryLine}>
                {store.first} {store.last}
              </Text>
              <Text style={styles.summaryMuted}>{store.email}</Text>
              <Text style={styles.summaryMuted}>Lives in {store.country}</Text>
              {store.roles.length ? (
                <Text style={styles.summaryMuted}>
                  Roles: {store.roles.join(", ")}
                </Text>
              ) : null}
              {store.workModes.length ? (
                <Text style={styles.summaryMuted}>
                  Work: {store.workModes.join(", ")}
                </Text>
              ) : null}
              {store.locations.length ? (
                <Text style={styles.summaryMuted}>
                  Markets: {store.locations.join(", ")}
                </Text>
              ) : null}
              {store.rightToWork ? (
                <Text style={styles.summaryMuted}>
                  Right to work: {store.rightToWork} (you stated this)
                </Text>
              ) : null}
              <Text style={styles.summaryMuted}>
                Fit scores explain profile match — not a chance of getting hired.
              </Text>
            </View>
            <Text style={[styles.bundleLabel, { marginTop: 16 }]}>
              Privacy
            </Text>
            <View style={styles.privacyCard}>
              {PRIVACY_TOGGLES.map((item) => (
                <View key={item.key} style={styles.consentRow}>
                  <Switch
                    accessibilityLabel={item.label}
                    value={store[item.key]}
                    onValueChange={(v) => store.setPrivacy(item.key, v)}
                    trackColor={{ false: theme.line, true: theme.jade }}
                  />
                  <Text style={styles.consentText}>{item.label}</Text>
                </View>
              ))}
            </View>
          </>
        ) : null}
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: insets.bottom + 12 }]}>
        <Button
          testID="onboarding-continue"
          label={
            stepNo === 1
              ? continueLabel ?? "Continue"
              : stepNo === 2
                ? store.resumePath
                  ? "Continue"
                  : "Choose how to start to continue"
                : stepNo === MOMENTUM_TOTAL
                  ? finishing
                    ? "Saving…"
                    : "Continue to resume"
                  : "Continue"
          }
          disabled={
            finishing ||
            (stepNo === 1
              ? Boolean(continueLabel)
              : stepNo === 2
                ? !store.resumePath
                : false)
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
  const theme = useThemeColors();
  const styles = useThemedStyles(createOnboardingStyles);
  return (
    <View style={styles.field}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        placeholderTextColor={theme.muted}
        style={[styles.input, error ? styles.inputError : null]}
        {...input}
      />
      {error ? <Text style={styles.error}>{error}</Text> : null}
      {hint && !error ? <Text style={styles.hint}>{hint}</Text> : null}
    </View>
  );
}

function createOnboardingStyles(c: ThemeColors) {
  return StyleSheet.create({
  screen: { flex: 1, backgroundColor: c.paper },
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
    borderRadius: radii.tag,
    borderWidth: 1,
    borderColor: c.line,
    backgroundColor: c.surface,
    alignItems: "center",
    justifyContent: "center",
  },
  skipBtn: {
    height: 44,
    paddingHorizontal: 12,
    justifyContent: "center",
  },
  skipText: {
    fontFamily: "Inter_600SemiBold",
    fontSize: fontSizes.body,
    fontWeight: "600",
    color: c.muted,
  },
  bundleLabel: {
    marginTop: 16,
    marginBottom: 8,
    fontFamily: "SpaceGrotesk_600SemiBold",
    fontSize: fontSizes.body,
    fontWeight: "600",
    color: c.ink,
  },
  chipWrap: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  optionChip: {
    height: 40,
    paddingHorizontal: 14,
    borderRadius: radii.tag,
    borderWidth: 1,
    borderColor: c.line,
    backgroundColor: c.surface,
    justifyContent: "center",
  },
  optionChipActive: {
    borderColor: c.ink,
    backgroundColor: c.ink,
  },
  optionChipText: {
    fontSize: fontSizes.small,
    fontWeight: "500",
    color: c.ink,
  },
  optionChipTextActive: { color: c.surface },
  privacyCard: {
    padding: 16,
    borderRadius: radii.button,
    backgroundColor: c.surface,
    gap: 14,
  },
  summaryCard: {
    padding: 20,
    borderRadius: radii.card,
    backgroundColor: c.surface,
    gap: 6,
  },
  summaryLine: {
    fontFamily: "SpaceGrotesk_600SemiBold",
    fontSize: fontSizes.heading,
    fontWeight: "600",
    color: c.ink,
  },
  summaryMuted: { fontSize: fontSizes.body, color: c.muted },
  knowCard: {
    padding: 16,
    borderRadius: radii.button,
    backgroundColor: c["tint-green"],
    gap: 8,
  },
  knowTitle: {
    fontFamily: "Inter_600SemiBold",
    fontSize: fontSizes.body,
    fontWeight: "600",
    color: c["on-tint-green"],
  },
  knowLine: {
    fontSize: fontSizes.small,
    lineHeight: 19,
    color: c["on-tint-green"],
  },
  hint: {
    fontFamily: "Inter_400Regular",
    fontSize: fontSizes.label,
    color: c.muted,
    marginTop: -8,
  },
  backChevron: {
    fontSize: fontSizes.headline,
    lineHeight: 36,
    color: c.ink,
    marginTop: -2,
  },
  sectionLabel: {
    fontFamily: "Inter_600SemiBold",
    fontSize: fontSizes.label,
    letterSpacing: 1,
    textTransform: "uppercase",
    color: c.jade,
    fontWeight: "600",
  },
  stepMeta: {
    fontFamily: "Inter_400Regular",
    fontSize: fontSizes.small,
    color: c.muted,
  },
  completenessCue: {
    fontFamily: "Inter_400Regular",
    fontSize: fontSizes.label,
    lineHeight: 17,
    color: c.muted,
    paddingHorizontal: parseInt(space.screenX, 10),
    marginBottom: 4,
  },
  main: {
    padding: parseInt(space.screenX, 10),
    gap: 16,
    paddingBottom: 24,
  },
  title: {
    fontFamily: "SpaceGrotesk_600SemiBold",
    fontSize: fontSizes.headline,
    lineHeight: 33,
    fontWeight: "600",
    color: c.ink,
  },
  sub: {
    fontFamily: "Inter_400Regular",
    fontSize: fontSizes.body,
    lineHeight: 22,
    color: c.muted,
    marginTop: -8,
  },
  row2: { flexDirection: "row", gap: 12 },
  field: { flex: 1, gap: 8 },
  fieldLabel: {
    fontFamily: "Inter_600SemiBold",
    fontSize: fontSizes.body,
    fontWeight: "600",
    color: c.ink,
  },
  input: {
    height: 52,
    paddingHorizontal: 14,
    borderRadius: radii.input,
    borderWidth: 1,
    borderColor: c.line,
    backgroundColor: c.surface,
    fontFamily: "Inter_400Regular",
    fontSize: fontSizes.lead,
    color: c.ink,
  },
  inputError: { borderColor: c["on-tint-red"] },
  error: { fontSize: fontSizes.label, color: c["on-tint-red"] },
  countryGrid: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  countryChip: {
    paddingHorizontal: 12,
    height: 36,
    borderRadius: radii.tag,
    borderWidth: 1,
    borderColor: c.line,
    backgroundColor: c.surface,
    justifyContent: "center",
  },
  countryChipActive: {
    borderColor: c.jade,
    backgroundColor: c["tint-green"],
  },
  countryChipText: { fontSize: fontSizes.small, color: c.ink },
  countryChipTextActive: { color: c["jade-dark"], fontWeight: "600" },
  consentRow: { flexDirection: "row", alignItems: "center", gap: 12 },
  consentText: {
    flex: 1,
    fontFamily: "Inter_400Regular",
    fontSize: fontSizes.body,
    color: c.ink,
  },
  choiceStack: { gap: 10 },
  choiceRow: {
    minHeight: 56,
    paddingHorizontal: 16,
    borderRadius: radii.button,
    borderWidth: 1.5,
    borderColor: c.line,
    backgroundColor: c.surface,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  choiceRowActive: {
    borderColor: c.jade,
    backgroundColor: c["tint-green"],
  },
  choiceRowText: {
    flex: 1,
    fontFamily: "Inter_600SemiBold",
    fontSize: fontSizes.lead,
    fontWeight: "600",
    color: c.ink,
  },
  choiceRowTextActive: { color: c["jade-dark"] },
  choiceMark: {
    width: 22,
    fontSize: fontSizes.lead,
    fontWeight: "700",
    color: c.jade,
    textAlign: "right",
  },
  choiceCard: {
    padding: 18,
    borderRadius: radii.card,
    borderWidth: 1.5,
    borderColor: c.line,
    backgroundColor: c.surface,
    gap: 6,
    minHeight: 88,
  },
  choiceCardActive: {
    borderColor: c.jade,
    backgroundColor: c["tint-green"],
  },
  choiceKicker: {
    fontFamily: "Inter_600SemiBold",
    fontSize: fontSizes.label,
    letterSpacing: 0.6,
    textTransform: "uppercase",
    color: c.jade,
    fontWeight: "600",
  },
  choiceTitle: {
    fontFamily: "Inter_600SemiBold",
    fontSize: fontSizes.lead,
    fontWeight: "600",
    color: c.ink,
  },
  choiceBody: { fontSize: fontSizes.small, color: c.muted },
  stubNote: { fontSize: fontSizes.label, color: c.muted, lineHeight: 18 },
  footer: {
    paddingHorizontal: parseInt(space.screenX, 10),
    paddingTop: 8,
  },
  forgotInline: {
    alignSelf: "flex-start",
    minHeight: 44,
    justifyContent: "center",
    marginTop: -8,
  },
  forgotInlineText: {
    fontFamily: "Inter_600SemiBold",
    fontSize: fontSizes.body,
    fontWeight: "600",
  },
});
}

