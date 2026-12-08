import { useThemeColors, type ThemeColors } from "@/lib/theme/colors";
import { space } from "@hireasian/tokens";
import { StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Button } from "./Button";
import { fontSizes, radii } from "@/lib/theme/type";

type Kind = "empty" | "error" | "offline" | "info";

type Props = {
  kind: Kind;
  title: string;
  body: string;
  actionLabel?: string;
  onAction?: () => void;
  secondaryLabel?: string;
  onSecondary?: () => void;
  /** Short glyph in a tinted badge, e.g. "!" or "✓". */
  glyph?: string;
  /** Whole-screen status (Noom / N26 pattern): centered message, buttons pinned to the thumb zone. */
  fill?: boolean;
};

const DEFAULTS: Record<Kind, { action: string; tint: "tint-red" | "tint-amber" | "tint-green" | "tint-blue" }> = {
  empty: { action: "Explore jobs", tint: "tint-green" },
  error: { action: "Retry", tint: "tint-red" },
  offline: { action: "Try again", tint: "tint-amber" },
  info: { action: "Continue", tint: "tint-blue" },
};

const onTint = (t: ThemeColors, tint: string) => t[`on-${tint}` as keyof ThemeColors];

/** Loading/empty/error/offline — every data screen needs these. */
export function DataState({
  kind,
  title,
  body,
  actionLabel,
  onAction,
  secondaryLabel,
  onSecondary,
  glyph,
  fill = false,
}: Props) {
  const theme = useThemeColors();
  const insets = useSafeAreaInsets();
  const { action, tint } = DEFAULTS[kind];
  const label = actionLabel ?? action;
  const ctas =
    onAction || onSecondary ? (
      <View style={[styles.cta, { gap: fill ? 4 : 10 }]}>
        {onAction ? <Button label={label} onPress={onAction} variant="primary" /> : null}
        {onSecondary && secondaryLabel ? (
          <Button label={secondaryLabel} onPress={onSecondary} variant={fill ? "ghost" : "secondary"} />
        ) : null}
      </View>
    ) : null;
  const message = (
    <View style={[styles.message, fill && styles.messageFill]}>
      {glyph ? (
        <View style={[styles.badge, { backgroundColor: theme[tint] }]} importantForAccessibility="no">
          <Text style={[styles.glyph, { color: onTint(theme, tint) }]}>{glyph}</Text>
        </View>
      ) : null}
      <Text accessibilityRole="header" style={[styles.title, fill && styles.center, { color: theme.ink }]}>
        {title}
      </Text>
      <Text style={[styles.body, fill && styles.center, { color: theme.muted }]}>{body}</Text>
    </View>
  );

  if (!fill) {
    return (
      <View style={styles.wrap} accessibilityRole="summary">
        {message}
        {ctas}
      </View>
    );
  }
  return (
    <View
      style={[styles.screen, { backgroundColor: theme.paper, paddingTop: insets.top + 24, paddingBottom: insets.bottom + 16 }]}
      accessibilityRole="summary"
    >
      {message}
      {ctas}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    paddingHorizontal: parseInt(space.screenX, 10),
    paddingVertical: 32,
    gap: 8,
  },
  screen: { flex: 1, paddingHorizontal: parseInt(space.screenX, 10) },
  message: { alignItems: "flex-start", gap: 8 },
  messageFill: { flex: 1, alignItems: "center", justifyContent: "center", gap: 12 },
  center: { textAlign: "center" },
  badge: { width: 72, height: 72, borderRadius: radii.tag, alignItems: "center", justifyContent: "center", marginBottom: 8 },
  glyph: { fontFamily: "SpaceGrotesk_600SemiBold", fontSize: fontSizes.headline, fontWeight: "600" },
  title: {
    fontFamily: "SpaceGrotesk_600SemiBold",
    fontSize: fontSizes.title,
    fontWeight: "600",
    letterSpacing: -0.4,
  },
  body: {
    fontSize: fontSizes.body,
    lineHeight: 22,
  },
  cta: {
    marginTop: 16,
    alignSelf: "stretch",
  },
});
