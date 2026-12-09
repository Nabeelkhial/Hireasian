import { userFacingApiError } from "@/lib/apiErrors";
import { Button } from "@/components/ui/Button";
import { apiPost } from "@/lib/api";
import { RESUME_TEMPLATES, type ResumeTemplateId } from "@/lib/resume/templates";
import { useOnboardingStore } from "@/stores/onboarding";
import { useSessionStore } from "@/stores/session";
import { useThemeColors, type ThemeColors } from "@/lib/theme/colors";
import { space } from "@hireasian/tokens";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useMemo, useState } from "react";
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { fontSizes, radii } from "@/lib/theme/type";

type Exp = { title: string; company: string; dates: string; bullets: string };

export default function ResumeBuilderScreen() {
  const colors = useThemeColors();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const { templateId } = useLocalSearchParams<{ templateId: string }>();
  const tplId = (templateId || "classic") as ResumeTemplateId;
  const tpl = RESUME_TEMPLATES.find((t) => t.id === tplId) ?? RESUME_TEMPLATES[0];
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const store = useOnboardingStore();
  const setSession = useSessionStore((s) => s.setSession);
  const accessToken = useSessionStore((s) => s.accessToken);
  const candidate = useSessionStore((s) => s.candidate);

  const [step, setStep] = useState(0);
  const [summary, setSummary] = useState("");
  const [exp, setExp] = useState<Exp>({
    title: store.roles[0] || "",
    company: "",
    dates: "",
    bullets: "",
  });
  const [eduSchool, setEduSchool] = useState("");
  const [eduDegree, setEduDegree] = useState("");
  const [eduYear, setEduYear] = useState("");
  const [skillsText, setSkillsText] = useState(store.skills.join(", "));
  const [projectName, setProjectName] = useState("");
  const [projectDetail, setProjectDetail] = useState("");
  const [projectUrl, setProjectUrl] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const showProjects = tpl.id !== "classic";

  const steps = useMemo(() => {
    const base = ["Summary", "Experience", "Education", "Skills"] as const;
    return showProjects ? ([...base, "Projects"] as const) : base;
  }, [showProjects]);

  const disabledReason = useMemo(() => {
    if (step === 1) {
      if (!exp.title.trim() && !exp.company.trim()) return "Add a role title or company to continue";
    }
    if (step === 3) {
      if (!skillsText.trim() && !summary.trim()) return "Add skills or a short summary to continue";
    }
    return null;
  }, [step, exp, skillsText, summary]);

  const goNext = () => {
    if (disabledReason) return;
    if (step < steps.length - 1) {
      setStep((s) => s + 1);
      return;
    }
    void submit();
  };

  const submit = async () => {
    setBusy(true);
    setError(null);
    try {
      const skills = skillsText
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);
      const bullets = exp.bullets
        .split("\n")
        .map((b) => b.replace(/^[-•]\s*/, "").trim())
        .filter(Boolean);
      const res = await apiPost<{
        data: {
          resume_status: string;
          resume_ready: boolean;
        };
      }>("/api/v1/resumes/from-template", {
        template_id: tpl.id,
        summary: summary.trim(),
        experience: [
          {
            title: exp.title.trim(),
            company: exp.company.trim(),
            dates: exp.dates.trim(),
            bullets,
          },
        ],
        education:
          eduSchool.trim() || eduDegree.trim()
            ? [{ school: eduSchool.trim(), degree: eduDegree.trim(), year: eduYear.trim() }]
            : [],
        skills,
        projects:
          projectName.trim() || projectDetail.trim()
            ? [
                {
                  name: projectName.trim(),
                  detail: projectDetail.trim(),
                  url: projectUrl.trim(),
                },
              ]
            : [],
      });
      if (accessToken && candidate) {
        await setSession(accessToken, {
          ...candidate,
          resume_status: res.data.resume_status,
          resume_ready: res.data.resume_ready,
          can_prepare: Boolean(candidate.can_prepare && res.data.resume_ready),
        });
      }
      router.replace("/paywall");
    } catch (e) {
      setError(userFacingApiError(e, "Couldn’t save resume"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={[styles.screen, { paddingTop: insets.top + 8 }]}>
      <Text style={styles.kicker}>{tpl.label}</Text>
      <Text style={styles.title}>{steps[step]}</Text>
      <Text style={styles.sub}>
        Step {step + 1} of {steps.length}. Only write what is true — we never invent claims.
      </Text>

      <ScrollView
        contentContainerStyle={styles.scroll}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {step === 0 ? (
          <Field
            label="Professional summary"
            value={summary}
            onChangeText={setSummary}
            placeholder="Two or three sentences about what you do"
            multiline
          />
        ) : null}

        {step === 1 ? (
          <>
            <Field label="Role title" value={exp.title} onChangeText={(t) => setExp({ ...exp, title: t })} />
            <Field label="Company" value={exp.company} onChangeText={(t) => setExp({ ...exp, company: t })} />
            <Field
              label="Dates"
              value={exp.dates}
              onChangeText={(t) => setExp({ ...exp, dates: t })}
              placeholder="2021 – Present"
            />
            <Field
              label="Bullets (one per line)"
              value={exp.bullets}
              onChangeText={(t) => setExp({ ...exp, bullets: t })}
              placeholder={"Shipped X\nLed Y"}
              multiline
            />
          </>
        ) : null}

        {step === 2 ? (
          <>
            <Field label="School" value={eduSchool} onChangeText={setEduSchool} />
            <Field label="Degree" value={eduDegree} onChangeText={setEduDegree} />
            <Field label="Year" value={eduYear} onChangeText={setEduYear} placeholder="2020" />
          </>
        ) : null}

        {step === 3 ? (
          <Field
            label="Skills (comma-separated)"
            value={skillsText}
            onChangeText={setSkillsText}
            placeholder="SQL, roadmaps, stakeholder management"
            multiline
          />
        ) : null}

        {step === 4 && showProjects ? (
          <>
            <Field label="Project name" value={projectName} onChangeText={setProjectName} />
            <Field
              label="What you did"
              value={projectDetail}
              onChangeText={setProjectDetail}
              multiline
            />
            <Field
              label="Link (optional)"
              value={projectUrl}
              onChangeText={setProjectUrl}
              placeholder="https://"
              autoCapitalize="none"
            />
          </>
        ) : null}

        {error ? <Text style={styles.error}>{error}</Text> : null}
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: insets.bottom + 12 }]}>
        <Button
          label={
            busy
              ? "Saving…"
              : disabledReason
                ? disabledReason
                : step === steps.length - 1
                  ? "Save master resume"
                  : "Continue"
          }
          disabled={busy || Boolean(disabledReason)}
          onPress={goNext}
        />
        {step > 0 ? (
          <Pressable accessibilityRole="button" onPress={() => setStep((s) => s - 1)} style={styles.back}>
            <Text style={styles.backText}>Back</Text>
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

function Field({
  label,
  value,
  onChangeText,
  placeholder,
  multiline,
  autoCapitalize,
}: {
  label: string;
  value: string;
  onChangeText: (t: string) => void;
  placeholder?: string;
  multiline?: boolean;
  autoCapitalize?: "none" | "sentences";
}) {
  const colors = useThemeColors();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  return (
    <View style={styles.field}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={colors.muted}
        style={[styles.input, multiline && styles.inputMulti]}
        multiline={multiline}
        autoCapitalize={autoCapitalize}
      />
    </View>
  );
}

const makeStyles = (colors: ThemeColors) =>
  StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.paper, paddingHorizontal: parseInt(space.screenX, 10) },
  kicker: {
    fontSize: fontSizes.label,
    fontWeight: "600",
    letterSpacing: 0.96,
    textTransform: "uppercase",
    color: colors.jade,
  },
  title: {
    marginTop: 8,
    fontFamily: "SpaceGrotesk_600SemiBold",
    fontSize: fontSizes.headline,
    lineHeight: 36,
    color: colors.ink,
  },
  sub: { marginTop: 8, fontSize: fontSizes.body, lineHeight: 21, color: colors.muted },
  scroll: { paddingTop: 20, paddingBottom: 16, gap: 12 },
  field: { gap: 6, flexShrink: 0 },
  fieldLabel: { fontSize: fontSizes.small, fontWeight: "600", color: colors.ink },
  input: {
    minHeight: 44,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radii.button,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: fontSizes.body,
    color: colors.ink,
    backgroundColor: colors.surface,
  },
  inputMulti: { minHeight: 100, textAlignVertical: "top" },
  error: { color: colors.danger, fontSize: fontSizes.small },
  footer: { gap: 8, paddingTop: 8 },
  back: { minHeight: 44, alignItems: "center", justifyContent: "center" },
  backText: { fontSize: fontSizes.body, fontWeight: "600", color: colors.ink },
});
