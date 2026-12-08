import { Button } from "@/components/ui/Button";
import { RESUME_TEMPLATES, type ResumeTemplateId } from "@/lib/resume/templates";
import { useThemeColors, type ThemeColors } from "@/lib/theme/colors";
import { space } from "@hireasian/tokens";
import { useRouter } from "expo-router";
import { useMemo, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { fontSizes, radii } from "@/lib/theme/type";

export default function ResumeTemplatesScreen() {
  const colors = useThemeColors();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const [selected, setSelected] = useState<ResumeTemplateId | null>(null);

  return (
    <View style={[styles.screen, { paddingTop: insets.top + 8 }]}>
      <Text style={styles.kicker}>Resume</Text>
      <Text style={styles.title}>Choose a template</Text>
      <Text style={styles.sub}>
        We’ll build a master resume employers can view and download. You can upload a file later.
      </Text>

      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        {RESUME_TEMPLATES.map((t) => {
          const active = selected === t.id;
          return (
            <Pressable
              key={t.id}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
              onPress={() => setSelected(t.id)}
              style={[styles.card, active && styles.cardActive]}
            >
              <TemplateThumb id={t.id} colors={colors} active={active} />
              <Text style={styles.cardTitle}>{t.label}</Text>
              <Text style={styles.cardBody}>{t.description}</Text>
            </Pressable>
          );
        })}
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: insets.bottom + 12 }]}>
        <Button
          label={selected ? "Continue" : "Pick a template to continue"}
          disabled={!selected}
          onPress={() =>
            router.push({
              pathname: "/resume/builder",
              params: { templateId: selected! },
            })
          }
        />
        <Pressable
          accessibilityRole="button"
          onPress={() => router.replace("/resume/review")}
          style={styles.alt}
        >
          <Text style={styles.altText}>I have a PDF or Word file instead</Text>
        </Pressable>
      </View>
    </View>
  );
}

/** stoic pattern: show the page, not just a name. Rough layout sketch per template. */
function TemplateThumb({ id, colors, active }: { id: ResumeTemplateId; colors: ThemeColors; active: boolean }) {
  const line = (w: `${number}%`, strong = false) => (
    <View style={{ height: strong ? 5 : 3, width: w, borderRadius: radii.sm, backgroundColor: strong ? colors.ink : colors.line }} />
  );
  const accent = active ? colors.jade : colors.muted;
  const body = (
    <View style={{ flex: 1, gap: 4 }}>
      {line("60%", true)}
      {line("40%")}
      <View style={{ height: 4 }} />
      {line("90%")}
      {line("80%")}
      {line("85%")}
      <View style={{ height: 4 }} />
      {line("90%")}
      {line("70%")}
    </View>
  );
  return (
    <View
      importantForAccessibility="no-hide-descendants"
      style={{ aspectRatio: 0.75, borderRadius: radii.sm, backgroundColor: colors.paper, padding: 8, flexDirection: "row", gap: 6 }}
    >
      {id === "creative" ? <View style={{ width: "28%", borderRadius: radii.sm, backgroundColor: accent, opacity: 0.35 }} /> : null}
      {id === "engineering" ? (
        <>
          {body}
          <View style={{ width: "30%", gap: 4 }}>
            {line("100%", true)}
            {line("80%")}
            {line("90%")}
          </View>
        </>
      ) : (
        <View style={{ flex: 1, gap: 4 }}>
          {id === "product" ? <View style={{ height: 3, width: "100%", backgroundColor: accent }} /> : null}
          {body}
        </View>
      )}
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
  scroll: { paddingTop: 20, paddingBottom: 16, gap: 12, flexDirection: "row", flexWrap: "wrap" },
  card: {
    width: "48%",
    flexGrow: 1,
    padding: 12,
    borderRadius: radii.button,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.surface,
    gap: 6,
    flexShrink: 0,
  },
  cardActive: { borderColor: colors.jade, borderWidth: 2 },
  cardTitle: { fontSize: fontSizes.lead, fontWeight: "600", color: colors.ink },
  cardBody: { fontSize: fontSizes.small, lineHeight: 19, color: colors.muted },
  footer: { gap: 10, paddingTop: 8 },
  alt: { minHeight: 44, alignItems: "center", justifyContent: "center" },
  altText: { fontSize: fontSizes.body, fontWeight: "600", color: colors.ink },
});
