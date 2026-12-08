import { useThemeColors } from "@/lib/theme/colors";
import { fontSizes } from "@/lib/theme/type";
import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from "react-native";

export type GlanceRow = { icon: string; text: string | null | undefined };

/**
 * "At a glance" (Handshake pattern): one icon row per fact, and only the facts that exist —
 * a missing value hides its row instead of printing "unknown". Renders nothing when empty.
 */
export function Glance({
  rows,
  label = "At a glance",
  style,
}: {
  rows: GlanceRow[];
  label?: string;
  style?: StyleProp<ViewStyle>;
}) {
  const theme = useThemeColors();
  const shown = rows.filter((r): r is { icon: string; text: string } => Boolean(r.text));
  if (!shown.length) return null;
  return (
    <View style={[styles.wrap, style]} accessibilityLabel={label}>
      {shown.map((r) => (
        <View key={`${r.icon}${r.text}`} style={styles.row}>
          <Text style={styles.icon} importantForAccessibility="no" accessibilityElementsHidden>
            {r.icon}
          </Text>
          <Text style={[styles.text, { color: theme.ink }]}>{r.text}</Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 10 },
  row: { flexDirection: "row", alignItems: "center", gap: 10 },
  icon: { fontSize: fontSizes.lead, width: 22, textAlign: "center" },
  text: { fontSize: fontSizes.body, flex: 1, lineHeight: 21 },
});
