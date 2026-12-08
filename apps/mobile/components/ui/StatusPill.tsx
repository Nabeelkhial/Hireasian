import { TRACKER_STATUS_LABEL, trackerStatusDot, type TrackerStatus } from "@/lib/applications/tracker";
import { useThemeColors } from "@/lib/theme/colors";
import { fontSizes, radii } from "@/lib/theme/type";
import { StyleSheet, Text, View } from "react-native";

/** Application status as a dot + label pill — the same colors as the tracker's group dots. */
export function StatusPill({ status }: { status: string }) {
  const theme = useThemeColors();
  const color = trackerStatusDot(status as TrackerStatus, theme) ?? theme.muted;
  const label = TRACKER_STATUS_LABEL[status as TrackerStatus] ?? status;
  return (
    <View style={[styles.pill, { borderColor: theme.line, backgroundColor: theme.surface }]}>
      <View style={[styles.dot, { backgroundColor: color }]} />
      <Text style={[styles.text, { color: theme.ink }]} numberOfLines={1}>
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  pill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 10,
    minHeight: 28,
    borderRadius: radii.tag,
    borderWidth: 1,
    alignSelf: "flex-start",
    flexShrink: 1,
  },
  dot: { width: 8, height: 8, borderRadius: radii.tag },
  text: { fontSize: fontSizes.label, fontWeight: "600" },
});
