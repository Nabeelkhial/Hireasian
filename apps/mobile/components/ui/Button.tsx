import { PressScale } from "@/components/motion/PressScale";
import { useThemeColors } from "@/lib/theme/colors";
import { size } from "@hireasian/tokens";
import {
  ActivityIndicator,
  StyleSheet,
  Text,
  type PressableProps,
} from "react-native";
import { fontSizes, radii } from "@/lib/theme/type";

type Variant = "primary" | "secondary" | "jade" | "ghost";

type Props = Omit<PressableProps, "style"> & {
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
  const ghost = variant === "ghost";
  const bg = ghost ? "transparent" : variant === "secondary" ? theme.surface : theme.jade;
  const fg = ghost ? theme.jade : variant === "secondary" ? theme.ink : theme.surface;
  const border = variant === "secondary" ? theme.line : "transparent";

  return (
    // Spring press (UI thread) via PressScale; disabled buttons don't receive presses.
    <PressScale
      accessibilityRole="button"
      accessibilityState={{ disabled: isDisabled }}
      disabled={isDisabled}
      style={[
        styles.base,
        { backgroundColor: isDisabled && !ghost ? theme.line : bg, borderColor: border },
        variant === "secondary" || ghost ? styles.secondaryHeight : styles.primaryHeight,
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
    </PressScale>
  );
}

const styles = StyleSheet.create({
  base: {
    borderRadius: radii.button,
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
    fontSize: fontSizes.lead,
    fontWeight: "600",
  },
});
