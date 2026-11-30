import { colors, radius } from "@hireasian/tokens";
import { StyleSheet, Text, View } from "react-native";

export type SwipeCardJob = {
  id: string;
  title: string;
  company_name: string;
  location: string | null;
  source: string;
  fit_score: number | null;
};

type Props = {
  job: SwipeCardJob;
  yesOpacity?: number;
  noOpacity?: number;
};

export function SwipeCard({ job, yesOpacity = 0, noOpacity = 0 }: Props) {
  const initials = job.company_name
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? "")
    .join("");

  return (
    <View style={styles.card}>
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

      <View style={[styles.logo, { backgroundColor: colors.ink }]}>
        <Text style={styles.logoText}>{initials || "?"}</Text>
      </View>
      <Text style={styles.title}>{job.title}</Text>
      <Text style={styles.meta}>
        {job.company_name}
        {job.location ? ` · ${job.location}` : ""}
      </Text>
      <Text style={styles.via}>{job.source}</Text>

      <View style={styles.fitBox}>
        <Text style={styles.fitScore}>
          {job.fit_score ?? "—"}
          <Text style={styles.fitMuted}> /100 fit with your profile</Text>
        </Text>
        <Text style={styles.fitPlus}>+ Matched from your HireAsian feed</Text>
        <Text style={styles.fitGap}>− Full reasons unlock after profile parse</Text>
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
    right: 24,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 2,
    zIndex: 2,
  },
  stampYes: { borderColor: colors.jade },
  stampNo: { borderColor: colors.danger },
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
  fitScore: {
    fontFamily: "SpaceGrotesk_700Bold",
    fontSize: 28,
    fontWeight: "700",
    color: colors.jade,
  },
  fitMuted: {
    fontFamily: "Inter_400Regular",
    fontSize: 13,
    color: colors.muted,
    fontWeight: "400",
  },
  fitPlus: { fontSize: 14, color: colors.jade, fontWeight: "600" },
  fitGap: { fontSize: 14, color: colors["on-tint-red"], fontWeight: "600" },
});
