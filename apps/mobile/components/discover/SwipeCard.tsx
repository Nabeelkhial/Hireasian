import { useMemo } from "react";
import { MatchPill } from "@/components/ui/MatchPill";
import { swipeCardShadow, useThemeColors, type ThemeColors } from "@/lib/theme/colors";
import {
  humanEnum,
  joinMeta,
  locationLabel,
  postedAge,
  salaryLabel,
  workplaceLabel,
} from "@/lib/jobs/format";
import { useRouter } from "expo-router";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { fontSizes, radii } from "@/lib/theme/type";

export type SwipeCardJob = {
  id: string;
  title: string;
  company_name: string;
  location: string | null;
  source: string;
  fit_score: number | null;
  workplace_type?: string | null;
  employment_type?: string | null;
  seniority?: string | null;
  country_code?: string | null;
  remote_scope?: string | null;
  source_attribution?: string | null;
  salary_min?: number | null;
  salary_max?: number | null;
  salary_currency?: string | null;
  salary_period?: string | null;
  department?: string | null;
  skills?: string[] | null;
  summary?: string | null;
  status?: string | null;
  fetched_at?: string | null;
  published_at?: string | null;
};

export type SwipeCardFitHints = {
  /** True when master resume is parsed/ready — unlocks real fit framing. */
  resumeReady?: boolean;
  /** True when location / work-mode prefs are set for logistics dimensions. */
  prefsComplete?: boolean;
};

type Props = {
  job: SwipeCardJob;
  yesOpacity?: number;
  noOpacity?: number;
  prioOpacity?: number;
  onOpenDetails?: () => void;
  fitHints?: SwipeCardFitHints;
};

export function SwipeCard({
  job,
  yesOpacity = 0,
  noOpacity = 0,
  prioOpacity = 0,
  onOpenDetails,
  fitHints,
}: Props) {
  const theme = useThemeColors();
  const styles = useMemo(() => makeStyles(theme), [theme]);
  const initials = job.company_name
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? "")
    .join("");
  const router = useRouter();
  const scored = typeof job.fit_score === "number";
  const chips = [
    workplaceLabel(job),
    humanEnum(job.employment_type),
    humanEnum(job.seniority),
    salaryLabel(job),
  ].filter((c): c is string => Boolean(c));
  const skills = (job.skills ?? []).slice(0, 4);

  return (
    <View
      style={[
        styles.card,
        { backgroundColor: theme.surface, borderColor: theme.line },
        swipeCardShadow(theme),
      ]}
    >
      <View
        pointerEvents="none"
        style={[styles.stamp, styles.stampYes, { opacity: yesOpacity }]}
      >
        <Text style={styles.stampYesText}>INTERESTED</Text>
      </View>
      <View
        pointerEvents="none"
        style={[styles.stamp, styles.stampNo, { opacity: noOpacity }]}
      >
        <Text style={styles.stampNoText}>PASS</Text>
      </View>
      <View
        pointerEvents="none"
        style={[styles.stamp, styles.stampPrio, { opacity: prioOpacity }]}
      >
        <Text style={styles.stampPrioText}>PRIORITY</Text>
      </View>

      {/* Sparse postings (no summary, no skills) get a cover block instead of a blank card middle. */}
      {!job.summary && !skills.length ? (
        <View style={[styles.cover, { backgroundColor: theme.paper }]}>
          <Text style={[styles.coverText, { color: theme.ink }]}>{initials || "?"}</Text>
        </View>
      ) : (
        <View style={[styles.logo, { backgroundColor: theme.ink }]}>
          <Text style={styles.logoText}>{initials || "?"}</Text>
        </View>
      )}
      <Text style={styles.title}>{job.title}</Text>
      <Text style={styles.meta}>{job.company_name}</Text>
      <Text style={styles.meta}>
        {joinMeta(job.department, locationLabel(job), postedAge(job.published_at))}
      </Text>
      {chips.length ? (
        <View style={styles.chips}>
          {chips.map((c) => (
            <View key={c} style={styles.chip}>
              <Text style={styles.chipText}>{c}</Text>
            </View>
          ))}
        </View>
      ) : null}
      {/* Fills the card with the posting itself instead of empty space. */}
      {job.summary ? (
        <Text style={styles.snippet} numberOfLines={skills.length ? 4 : 7}>
          {job.summary}
        </Text>
      ) : null}

      <View style={styles.fitBox}>
        {scored ? (
          <View style={styles.fitHeader}>
            <Text style={styles.fitScore}>
              {job.fit_score}
              <Text style={styles.fitMuted}> /100 fit</Text>
            </Text>
            <MatchPill score={job.fit_score as number} />
          </View>
        ) : null}
        {skills.length ? (
          <View style={styles.chips}>
            {skills.map((name) => (
              <View key={name} style={[styles.chip, { backgroundColor: theme.surface }]}>
                <Text style={styles.chipText}>{name}</Text>
              </View>
            ))}
          </View>
        ) : null}
        {!scored && !fitHints?.resumeReady ? (
          <Pressable
            testID="discover-add-resume"
            accessibilityRole="button"
            onPress={() => router.push("/resume")}
            hitSlop={8}
          >
            <Text style={styles.detailsLink}>Add your resume to see your match</Text>
          </Pressable>
        ) : null}
        {onOpenDetails ? (
          <Pressable
            testID="discover-job-details"
            accessibilityRole="link"
            accessibilityLabel="See full details"
            onPress={onOpenDetails}
            hitSlop={8}
          >
            <Text style={styles.detailsLink}>See full details</Text>
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

// Themed: the card used light-only tokens, so its title vanished in dark mode.
const makeStyles = (colors: ThemeColors) => StyleSheet.create({
  card: {
    flex: 1,
    borderRadius: radii.swipeCard,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
    padding: 24,
    gap: 8,
  },
  stamp: {
    position: "absolute",
    top: 24,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: radii.sm,
    borderWidth: 2,
    zIndex: 2,
  },
  stampYes: { borderColor: colors.jade, right: 24 },
  stampNo: { borderColor: colors.danger, right: 24 },
  stampPrio: {
    borderColor: colors["on-tint-amber"],
    left: 24,
  },
  stampYesText: {
    color: colors.jade,
    fontWeight: "700",
    fontSize: fontSizes.small,
    letterSpacing: 0.8,
  },
  stampNoText: {
    color: colors.danger,
    fontWeight: "700",
    fontSize: fontSizes.small,
    letterSpacing: 0.8,
  },
  stampPrioText: {
    color: colors["on-tint-amber"],
    fontWeight: "700",
    fontSize: fontSizes.small,
    letterSpacing: 0.8,
  },
  logo: {
    width: 48,
    height: 48,
    borderRadius: radii.button,
    alignItems: "center",
    justifyContent: "center",
  },
  cover: {
    flex: 1,
    minHeight: 96,
    borderRadius: radii.button,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 8,
  },
  coverText: { fontFamily: "SpaceGrotesk_700Bold", fontSize: fontSizes.display * 1.6, fontWeight: "700", opacity: 0.85 },
  logoText: { color: colors.surface, fontWeight: "700", fontSize: fontSizes.lead },
  title: {
    fontFamily: "SpaceGrotesk_600SemiBold",
    fontSize: fontSizes.title,
    fontWeight: "600",
    color: colors.ink,
    lineHeight: 28,
  },
  meta: { fontSize: fontSizes.body, color: colors.muted },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: 4 },
  chip: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: radii.tag,
    backgroundColor: colors.paper,
    borderWidth: 1,
    borderColor: colors.line,
  },
  chipText: { fontSize: fontSizes.label, color: colors.ink, fontWeight: "500" },
  snippet: {
    marginTop: 8,
    fontSize: fontSizes.body,
    lineHeight: 21,
    color: colors.muted,
  },
  fitBox: {
    marginTop: "auto",
    padding: 16,
    borderRadius: radii.button,
    backgroundColor: colors.paper,
    gap: 8,
  },
  fitHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  fitScore: {
    fontFamily: "SpaceGrotesk_700Bold",
    fontSize: fontSizes.headline,
    fontWeight: "700",
    color: colors.jade,
    fontVariant: ["tabular-nums"],
  },
  fitMuted: {
    fontFamily: "Inter_400Regular",
    fontSize: fontSizes.small,
    color: colors.muted,
    fontWeight: "400",
  },
  detailsLink: {
    marginTop: 4,
    fontSize: fontSizes.body,
    fontWeight: "600",
    color: colors.jade,
  },
});
