import { userFacingApiError } from "@/lib/apiErrors";
import { Button } from "@/components/ui/Button";
import { ApiError, apiGet, apiPut, apiUpload } from "@/lib/api";
import { capture } from "@/lib/analytics";
import { useSessionStore } from "@/stores/session";
import { useThemeColors, type ThemeColors } from "@/lib/theme/colors";
import { space } from "@hireasian/tokens";
import * as DocumentPicker from "expo-document-picker";
import { useRouter } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { fontSizes, radii } from "@/lib/theme/type";

type Fact = {
  kind: string;
  value: string;
  source: string;
  confirmed: boolean;
  evidence?: string;
  section?: string;
  text?: string;
};

export default function ResumeReviewScreen() {
  const colors = useThemeColors();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const accessToken = useSessionStore((s) => s.accessToken);
  const candidate = useSessionStore((s) => s.candidate);
  const setSession = useSessionStore((s) => s.setSession);
  const [facts, setFacts] = useState<Fact[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState(
    "Upload a PDF or DOCX. Confirm facts — only confirmed lines go on your master resume.",
  );

  useEffect(() => {
    void (async () => {
      try {
        const res = await apiGet<{ data: { facts: Fact[]; message: string; resume_status: string } }>(
          "/api/v1/resumes/facts",
        );
        if (res.data.facts?.length) {
          setFacts(res.data.facts);
          setMessage(res.data.message);
        }
      } catch {
        // first-time upload path
      }
    })();
  }, []);

  const pickAndUpload = async () => {
    setError(null);
    const picked = await DocumentPicker.getDocumentAsync({
      type: [
        "application/pdf",
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        "text/markdown",
        "text/plain",
      ],
      copyToCacheDirectory: true,
      multiple: false,
    });
    if (picked.canceled || !picked.assets?.[0]) return;
    const asset = picked.assets[0];
    setBusy(true);
    try {
      const res = await apiUpload<{
        data: { facts: Fact[]; message: string; resume_status: string };
      }>("/api/v1/resumes", {
        uri: asset.uri,
        name: asset.name || "resume.pdf",
        type: asset.mimeType || "application/pdf",
      });
      setFacts(res.data.facts);
      setMessage(res.data.message);
      capture("resume_parse_finished", {
        result: res.data.resume_status === "partial" ? "partial" : "ok",
      });
    } catch (e) {
      if (e instanceof ApiError && e.code === "too_large") {
        setError("File too large (max 5 MB). Choose a smaller PDF or Word file.");
        capture("resume_parse_finished", { result: "too_large" });
      } else if (e instanceof ApiError && e.code === "unreadable") {
        setError(
          e.message ||
            "Couldn’t read this file. Try another PDF/Word doc, or build from a template.",
        );
        capture("resume_parse_finished", { result: "unreadable" });
      } else {
        setError(userFacingApiError(e, "Couldn’t parse resume"));
      }
    } finally {
      setBusy(false);
    }
  };

  const toggle = (index: number, confirmed: boolean) => {
    setFacts((prev) => prev.map((f, i) => (i === index ? { ...f, confirmed } : f)));
  };

  const saveAndContinue = async () => {
    setBusy(true);
    setError(null);
    try {
      const res = await apiPut<{
        data: { facts: Fact[]; resume_status: string; message: string };
      }>("/api/v1/resumes/facts", { facts });
      setFacts(res.data.facts);
      const ready = res.data.resume_status === "ready";
      if (accessToken && candidate) {
        await setSession(accessToken, {
          ...candidate,
          resume_status: res.data.resume_status,
          resume_ready: ready,
        });
      }
      if (!ready) {
        setError(
          "Confirm at least one role/experience and one skill (or summary) so we can mark your resume ready.",
        );
        return;
      }
      // Free launch: nothing to buy, so go straight to matches.
      router.replace(candidate?.free_launch ? "/discover" : "/paywall");
    } catch (e) {
      setError(userFacingApiError(e, "Couldn’t save facts"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={[styles.screen, { paddingTop: insets.top + 8 }]}>
      <Text style={styles.kicker}>Resume</Text>
      <Text style={styles.title}>Confirm what employers can see</Text>
      <Text style={styles.sub}>{message}</Text>

      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        {!facts.length ? (
          <Pressable
            accessibilityRole="button"
            onPress={() => void pickAndUpload()}
            style={styles.uploadCard}
            disabled={busy}
          >
            {busy ? (
              <ActivityIndicator color={colors.jade} />
            ) : (
              <>
                <Text style={styles.uploadTitle}>Choose PDF or Word</Text>
                <Text style={styles.uploadBody}>Up to 10 MB · max 20 pages · required</Text>
              </>
            )}
          </Pressable>
        ) : (
          facts.map((f, i) => (
            <View key={`${f.kind}-${f.value}-${i}`} style={styles.factRow}>
              <View style={styles.factCopy}>
                <Text style={styles.factKind}>
                  {(f.section || f.kind).toString()} · {f.source}
                </Text>
                <Text style={styles.factValue}>{f.value || f.text}</Text>
              </View>
              <Switch
                accessibilityLabel={`Confirm ${f.value}`}
                value={f.confirmed}
                onValueChange={(v) => toggle(i, v)}
                trackColor={{ false: colors.line, true: colors.jade }}
              />
            </View>
          ))
        )}
        {error ? <Text style={styles.error}>{error}</Text> : null}
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: insets.bottom + 12 }]}>
        {facts.length ? (
          <Button
            label={busy ? "Saving…" : "Save confirmed resume"}
            disabled={busy}
            onPress={() => void saveAndContinue()}
          />
        ) : (
          <Button
            label="Build with a template instead"
            variant="secondary"
            disabled={busy}
            onPress={() => router.replace("/resume/templates")}
          />
        )}
      </View>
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
  scroll: { paddingTop: 20, paddingBottom: 24, gap: 12 },
  uploadCard: {
    minHeight: 120,
    borderRadius: radii.button,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.surface,
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    padding: 20,
  },
  uploadTitle: { fontSize: fontSizes.lead, fontWeight: "600", color: colors.ink },
  uploadBody: { fontSize: fontSizes.small, color: colors.muted },
  factRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 14,
    borderRadius: radii.button,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.surface,
  },
  factCopy: { flex: 1, gap: 4 },
  factKind: { fontSize: fontSizes.label, fontWeight: "600", color: colors.muted, textTransform: "uppercase" },
  factValue: { fontSize: fontSizes.body, color: colors.ink, lineHeight: 21 },
  error: { color: colors.danger, fontSize: fontSizes.small },
  footer: { gap: 10, paddingTop: 8 },
});
