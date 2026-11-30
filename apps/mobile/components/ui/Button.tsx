import { colors, radius, size } from "@hireasian/tokens";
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
  const isDisabled = Boolean(disabled || loading);
  const bg =
    variant === "secondary"
      ? colors.surface
      : variant === "jade"
        ? colors.jade
        : colors.ink;
  const fg = variant === "secondary" ? colors.ink : colors.surface;
  const border =
    variant === "secondary" ? colors.line : "transparent";

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: isDisabled }}
      disabled={isDisabled}
      style={({ pressed }) => [
        styles.base,
        {
          backgroundColor: isDisabled ? colors.line : bg,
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
          style={[
            styles.label,
            { color: isDisabled ? colors.muted : fg },
          ]}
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
