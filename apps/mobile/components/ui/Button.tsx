import { useThemeColors } from "@/lib/theme/colors";
import { radius, size } from "@hireasian/tokens";
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  type PressableProps,
} from "react-native";

type Variant = "primary" | "secondary" | "jade";

type Props = PressableProps & {
  label: string;
  variant?: Variant;
  loading?: boolean;
};

export function Button({
  label,
  variant = "primary",
  loading = false,
  disabled,
  ...rest
}: Props) {
  const theme = useThemeColors();
  const isDisabled = Boolean(disabled || loading);
  const bg = variant === "secondary" ? theme.surface : theme.jade;
  const fg = variant === "secondary" ? theme.ink : theme.surface;
  const border = variant === "secondary" ? theme.line : "transparent";

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: isDisabled }}
      disabled={isDisabled}
      style={({ pressed }) => [
        styles.base,
        {
          backgroundColor: isDisabled ? theme.line : bg,
          borderColor: border,
          opacity: pressed && !isDisabled ? 0.92 : 1,
          transform: [{ scale: pressed && !isDisabled ? 0.97 : 1 }],
        },
        variant === "secondary" ? styles.secondaryHeight : styles.primaryHeight,
      ]}
      {...rest}
    >
      {loading ? (
        <ActivityIndicator color={fg} />
      ) : (
        <Text
          style={[styles.label, { color: isDisabled ? theme.muted : fg }]}
        >
          {label}
        </Text>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    borderRadius: parseInt(radius.button, 10),
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 16,
  },
  primaryHeight: {
    minHeight: parseInt(size.buttonPrimary, 10),
  },
  secondaryHeight: {
    minHeight: parseInt(size.buttonSecondary, 10),
  },
  label: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 16,
    fontWeight: "600",
  },
});
