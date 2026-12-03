import { useThemeColors } from "@/lib/theme/colors";
import { fontSize, space } from "@hireasian/tokens";
import { StyleSheet, Text, View } from "react-native";
import { Button } from "./Button";

type Kind = "empty" | "error" | "offline";

type Props = {
  kind: Kind;
  title: string;
  body: string;
  actionLabel?: string;
  onAction?: () => void;
  secondaryLabel?: string;
  onSecondary?: () => void;
};

const DEFAULTS: Record<Kind, { action: string }> = {
  empty: { action: "Explore jobs" },
  error: { action: "Retry" },
  offline: { action: "Try again" },
};

/** Loading/empty/error/offline — every data screen needs these. */
export function DataState({
  kind,
  title,
  body,
  actionLabel,
  onAction,
  secondaryLabel,
  onSecondary,
}: Props) {
  const theme = useThemeColors();
  const label = actionLabel ?? DEFAULTS[kind].action;
  return (
    <View style={styles.wrap} accessibilityRole="summary">
      <Text style={[styles.title, { color: theme.ink }]}>{title}</Text>
      <Text style={[styles.body, { color: theme.muted }]}>{body}</Text>
      {onAction || onSecondary ? (
        <View style={styles.cta}>
          {onAction ? (
            <Button label={label} onPress={onAction} variant="primary" />
          ) : null}
          {onSecondary && secondaryLabel ? (
            <Button label={secondaryLabel} onPress={onSecondary} variant="secondary" />
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    paddingHorizontal: parseInt(space.screenX, 10),
    paddingVertical: 32,
    alignItems: "flex-start",
    gap: 8,
  },
  title: {
    fontFamily: "SpaceGrotesk_600SemiBold",
    fontSize: parseInt(fontSize.title, 10),
    fontWeight: "600",
    letterSpacing: -0.4,
  },
  body: {
    fontSize: parseInt(fontSize.body, 10),
    lineHeight: 22,
  },
  cta: {
    marginTop: 16,
    alignSelf: "stretch",
    gap: 10,
  },
});
