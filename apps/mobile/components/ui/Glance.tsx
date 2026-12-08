import { useThemeColors } from "@/lib/theme/colors";
import { fontSizes } from "@/lib/theme/type";
import { SymbolView } from "expo-symbols";
import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from "react-native";

// ponytail: callers keep passing an emoji key; it renders as a native SF Symbol / Material icon.
const SYMBOLS: Record<string, { ios: string; android: string }> = {
  "💰": { ios: "dollarsign.circle", android: "payments" },
  "📍": { ios: "mappin.and.ellipse", android: "location_on" },
  "💼": { ios: "briefcase", android: "work" },
  "🏢": { ios: "building.2", android: "apartment" },
  "🗓": { ios: "calendar", android: "calendar_today" },
  "🧭": { ios: "safari", android: "explore" },
  "✅": { ios: "checkmark.seal", android: "verified" },
  "🎯": { ios: "target", android: "target" },
  "📨": { ios: "envelope", android: "mail" },
  "🔁": { ios: "arrow.clockwise", android: "autorenew" },
  "🧾": { ios: "doc.text", android: "receipt" },
};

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
          {SYMBOLS[r.icon] ? (
            <SymbolView
              name={SYMBOLS[r.icon] as never}
              tintColor={theme.muted}
              size={18}
              style={styles.symbol}
              accessibilityElementsHidden
            />
          ) : (
            <Text style={styles.icon} importantForAccessibility="no" accessibilityElementsHidden>
              {r.icon}
            </Text>
          )}
          <Text style={[styles.text, { color: theme.ink }]}>{r.text}</Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 10 },
  row: { flexDirection: "row", alignItems: "center", gap: 10 },
  symbol: { width: 22, height: 18 },
  icon: { fontSize: fontSizes.lead, width: 22, textAlign: "center" },
  text: { fontSize: fontSizes.body, flex: 1, lineHeight: 21 },
});
