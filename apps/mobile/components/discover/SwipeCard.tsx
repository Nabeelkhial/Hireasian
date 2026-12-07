import { MatchPill } from "@/components/ui/MatchPill";
import { swipeCardShadow, useThemeColors } from "@/lib/theme/colors";
import { colors, radius } from "@hireasian/tokens";
import { Pressable, StyleSheet, Text, View } from "react-native";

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
  status?: string | null;
  fetched_at?: string | null;
};

export type SwipeCardFitHints = {
  /** True when master resume is parsed/ready — unlocks real fit framing. */
  resumeReady?: boolean;
  /** True when location / work-mode prefs are set for logistics dimensions. */
  prefsComplete?: boolean;
};

function workplaceLabel(job: SwipeCardJob): string {
  if (job.workplace_type === "remote") {
    if (job.remote_scope === "worldwide") return "Remote · Worldwide";
    if (job.remote_scope === "country_restricted") return "Remote · Limited countries";
    return "Remote";
  }
  if (job.workplace_type === "hybrid") return "Hybrid";
  if (job.workplace_type === "onsite") return "Onsite";
  return "Workplace unknown";
}

function locationLabel(job: SwipeCardJob): string {
  if (job.location?.trim()) return job.location.trim();
  if (job.country_code) return job.country_code;
  return "Location unknown";
}

function salaryLabel(job: SwipeCardJob): string | null {
  if (job.salary_min == null && job.salary_max == null) return null;
  const cur = job.salary_currency || "";
  if (job.salary_min != null && job.salary_max != null) {
    return `${cur} ${Math.round(job.salary_min)}–${Math.round(job.salary_max)}`.trim();
  }
  const v = job.salary_min ?? job.salary_max;
  return `${cur} ${Math.round(v as number)}`.trim();
}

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
  const initials = job.company_name
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? "")
    .join("");
  const salary = salaryLabel(job);
  const via = job.source_attribution || job.source;
  const resumeReady = Boolean(fitHints?.resumeReady);
  const prefsComplete = Boolean(fitHints?.prefsComplete);
  const fitPlus = resumeReady
    ? "+ Fit uses your parsed resume — not a chance of getting hired"
    : "+ Matched from your HireAsian feed";
  const fitGap = !resumeReady
    ? "− Full reasons unlock after profile parse"
    : prefsComplete
      ? "− Open details for dimension-level fit reasons"
      : "− Add location / work mode prefs for fuller logistics reasons";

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

      <View style={[styles.logo, { backgroundColor: colors.ink }]}>
        <Text style={styles.logoText}>{initials || "?"}</Text>
      </View>
      <Text style={styles.title}>{job.title}</Text>
      <Text style={styles.meta}>
        {job.company_name} · {locationLabel(job)}
      </Text>
      <View style={styles.chips}>
        <View style={styles.chip}>
          <Text style={styles.chipText}>{workplaceLabel(job)}</Text>
        </View>
        {job.employment_type ? (
          <View style={styles.chip}>
            <Text style={styles.chipText}>{job.employment_type}</Text>
          </View>
        ) : null}
        {job.seniority ? (
          <View style={styles.chip}>
            <Text style={styles.chipText}>{job.seniority}</Text>
          </View>
        ) : null}
        {salary ? (
          <View style={styles.chip}>
            <Text style={styles.chipText}>{salary}</Text>
          </View>
        ) : null}
      </View>
      <Text style={styles.via}>Verified · {via}</Text>

      <View style={styles.fitBox}>
        <View style={styles.fitHeader}>
          <Text style={styles.fitScore}>
            {job.fit_score ?? "—"}
            <Text style={styles.fitMuted}> /100 fit</Text>
          </Text>
          {typeof job.fit_score === "number" ? (
            <MatchPill score={job.fit_score} />
          ) : null}
        </View>
        <Text style={styles.fitPlus}>{fitPlus}</Text>
        <Text style={styles.fitGap}>{fitGap}</Text>
        {onOpenDetails ? (
          <Pressable
            testID="discover-job-details"
            accessibilityRole="link"
            accessibilityLabel="See full details and reasons"
            onPress={onOpenDetails}
            hitSlop={8}
          >
            <Text style={styles.detailsLink}>See full details and reasons</Text>
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flex: 1,
    borderRadius: parseInt(radius.swipeCard, 10),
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
    borderRadius: 8,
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
    fontSize: 13,
    letterSpacing: 0.8,
  },
  stampNoText: {
    color: colors.danger,
    fontWeight: "700",
    fontSize: 13,
    letterSpacing: 0.8,
  },
  stampPrioText: {
    color: colors["on-tint-amber"],
    fontWeight: "700",
    fontSize: 13,
    letterSpacing: 0.8,
  },
  logo: {
    width: 48,
    height: 48,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  logoText: { color: colors.surface, fontWeight: "700", fontSize: 16 },
  title: {
    fontFamily: "SpaceGrotesk_600SemiBold",
    fontSize: 24,
    fontWeight: "600",
    color: colors.ink,
    lineHeight: 28,
  },
  meta: { fontSize: 14, color: colors.muted },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: 4 },
  chip: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: colors.paper,
    borderWidth: 1,
    borderColor: colors.line,
  },
  chipText: { fontSize: 12, color: colors.ink, fontWeight: "500" },
  via: {
    fontSize: 12,
    fontWeight: "600",
    letterSpacing: 0.5,
    textTransform: "uppercase",
    color: colors.jade,
  },
  fitBox: {
    marginTop: "auto",
    padding: 16,
    borderRadius: 16,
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
    fontSize: 28,
    fontWeight: "700",
    color: colors.jade,
    fontVariant: ["tabular-nums"],
  },
  fitMuted: {
    fontFamily: "Inter_400Regular",
    fontSize: 13,
    color: colors.muted,
    fontWeight: "400",
  },
  fitPlus: { fontSize: 14, color: colors.jade, fontWeight: "600" },
  fitGap: { fontSize: 14, color: colors["on-tint-red"], fontWeight: "600" },
  detailsLink: {
    marginTop: 4,
    fontSize: 14,
    fontWeight: "600",
    color: colors.jade,
  },
});
