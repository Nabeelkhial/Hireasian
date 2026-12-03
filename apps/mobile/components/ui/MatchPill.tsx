import { useThemeColors } from "@/lib/theme/colors";
import { fontSize, radius } from "@hireasian/tokens";
import { StyleSheet, Text, View } from "react-native";

type Props = {
  /** match-1.0 score 0–100 — never frame as hire chance */
  score: number;
  label?: string;
};

/** Fit signal pill — language is match/fit only. */
export function MatchPill({ score, label = "Match" }: Props) {
  const theme = useThemeColors();
  const clamped = Math.max(0, Math.min(100, Math.round(score)));
  const strong = clamped >= 90;
  return (
    <View
      accessibilityRole="text"
      accessibilityLabel={`${clamped} percent ${label}`}
      style={[
        styles.pill,
        {
          backgroundColor: strong ? theme["tint-green"] : theme["tint-amber"],
        },
      ]}
    >
      <Text
        style={[
          styles.value,
          { color: strong ? theme["on-tint-green"] : theme["on-tint-amber"] },
        ]}
      >
        {clamped}%
      </Text>
      <Text
        style={[
          styles.label,
          { color: strong ? theme["on-tint-green"] : theme["on-tint-amber"] },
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
    borderRadius: parseInt(radius.tag, 10),
    minHeight: 28,
  },
  value: {
    fontFamily: "SpaceGrotesk_600SemiBold",
    fontSize: parseInt(fontSize.small, 10),
    fontVariant: ["tabular-nums"],
    fontWeight: "600",
  },
  label: {
    fontSize: parseInt(fontSize.label, 10),
    fontWeight: "500",
  },
});
