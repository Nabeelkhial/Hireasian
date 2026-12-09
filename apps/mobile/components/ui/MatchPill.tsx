import { useThemeColors } from "@/lib/theme/colors";
import { StyleSheet, Text, View } from "react-native";
import { fontSizes, radii } from "@/lib/theme/type";

type Props = {
  /** match-1.0 score 0–100 — never frame as hire chance */
  score: number;
  label?: string;
};

/** Fit signal pill — language is match/fit only. */
export function MatchPill({ score, label = "Match" }: Props) {
  const theme = useThemeColors();
  const clamped = Math.max(0, Math.min(100, Math.round(score)));
  // One accent per view: strong fits get the jade tint, the rest stay neutral (amber read as a warning).
  const strong = clamped >= 80;
  return (
    <View
      accessibilityRole="text"
      accessibilityLabel={`${clamped} percent ${label}`}
      style={[
        styles.pill,
        {
          backgroundColor: strong ? theme["tint-green"] : theme.divider,
        },
      ]}
    >
      <Text
        style={[
          styles.value,
          { color: strong ? theme["on-tint-green"] : theme.muted },
        ]}
      >
        {clamped}%
      </Text>
      <Text
        style={[
          styles.label,
          { color: strong ? theme["on-tint-green"] : theme.muted },
        ]}
      >
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  pill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: radii.tag,
    minHeight: 28,
  },
  value: {
    fontFamily: "SpaceGrotesk_600SemiBold",
    fontSize: fontSizes.small,
    fontVariant: ["tabular-nums"],
    fontWeight: "600",
  },
  label: {
    fontSize: fontSizes.label,
    fontWeight: "500",
  },
});
