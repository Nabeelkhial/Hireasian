import { resolveDiffTokens, type DiffToken } from "@/lib/jobs/diffTokens";
import { useThemeColors } from "@/lib/theme/colors";
import { Text, type StyleProp, type TextStyle } from "react-native";
import { fontSizes } from "@/lib/theme/type";

type Props = {
  tokens?: DiffToken[] | null;
  /** Used to compute a local diff when `tokens` is empty. */
  original?: string | null;
  proposed?: string | null;
  style?: StyleProp<TextStyle>;
};

/** Screen-reader summary — colour is never the only cue. */
export function diffAccessibilityLabel(tokens: DiffToken[]): string {
  const parts: string[] = [];
  for (const t of tokens) {
    const text = t.text.trim();
    if (!text) continue;
    if (t.op === "delete") parts.push(`Removed: ${text}.`);
    else if (t.op === "insert") parts.push(`Added: ${text}.`);
    else parts.push(text);
  }
  return parts.join(" ");
}

/**
 * Inline diff: deletions struck through + muted, insertions underlined + jade.
 */
export function DiffText({ tokens, original, proposed, style }: Props) {
  const theme = useThemeColors();
  const resolved = resolveDiffTokens(tokens, original, proposed);
  if (!resolved.length) {
    return (
      <Text style={[{ color: theme.muted, fontSize: fontSizes.body, lineHeight: 20 }, style]}>(empty)</Text>
    );
  }
  return (
    <Text
      accessible
      accessibilityLabel={diffAccessibilityLabel(resolved)}
      style={[{ color: theme.ink, fontSize: fontSizes.body, lineHeight: 21 }, style]}
    >
      {resolved.map((t, i) => {
        if (t.op === "delete") {
          return (
            <Text
              key={i}
              style={{ textDecorationLine: "line-through", color: theme.muted }}
            >
              {t.text}
            </Text>
          );
        }
        if (t.op === "insert") {
          return (
            <Text
              key={i}
              style={{
                textDecorationLine: "underline",
                color: theme.jade,
                fontWeight: "600",
              }}
            >
              {t.text}
            </Text>
          );
        }
        return <Text key={i}>{t.text}</Text>;
      })}
    </Text>
  );
}
