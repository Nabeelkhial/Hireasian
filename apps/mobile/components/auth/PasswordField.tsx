import { useThemeColors, useThemedStyles, type ThemeColors } from "@/lib/theme/colors";
import { passwordStrengthHint } from "@/lib/auth/passwordPolicy";
import { useState } from "react";
import { Pressable, StyleSheet, Text, TextInput, View, type TextInputProps } from "react-native";
import { fontSizes, radii } from "@/lib/theme/type";

type Props = {
  label: string;
  value: string;
  onChangeText: (text: string) => void;
  showStrength?: boolean;
  error?: string;
} & Omit<TextInputProps, "value" | "onChangeText" | "secureTextEntry">;

export function PasswordField({
  label,
  value,
  onChangeText,
  showStrength = false,
  error,
  ...input
}: Props) {
  const theme = useThemeColors();
  const styles = useThemedStyles(createStyles);
  const [visible, setVisible] = useState(false);

  return (
    <View style={styles.field}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <View style={styles.inputRow}>
        <TextInput
          accessibilityLabel={label}
          placeholderTextColor={theme.muted}
          style={[styles.input, error ? styles.inputError : null, { flex: 1 }]}
          value={value}
          onChangeText={onChangeText}
          secureTextEntry={!visible}
          autoCapitalize="none"
          autoCorrect={false}
          textContentType="password"
          {...input}
        />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={visible ? "Hide password" : "Show password"}
          onPress={() => setVisible((v) => !v)}
          style={styles.toggle}
        >
          <Text style={styles.toggleText}>{visible ? "Hide" : "Show"}</Text>
        </Pressable>
      </View>
      {error ? <Text style={styles.error}>{error}</Text> : null}
      {showStrength && !error ? (
        <Text style={styles.hint}>{passwordStrengthHint(value)}</Text>
      ) : null}
    </View>
  );
}

function createStyles(c: ThemeColors) {
  return StyleSheet.create({
    field: { gap: 8 },
    fieldLabel: {
      fontFamily: "Inter_600SemiBold",
      fontSize: fontSizes.body,
      fontWeight: "600",
      color: c.ink,
    },
    inputRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
    },
    input: {
      height: 52,
      paddingHorizontal: 14,
      borderRadius: radii.input,
      borderWidth: 1,
      borderColor: c.line,
      backgroundColor: c.surface,
      fontFamily: "Inter_400Regular",
      fontSize: fontSizes.lead,
      color: c.ink,
    },
    inputError: { borderColor: c["on-tint-red"] },
    toggle: {
      minWidth: 44,
      minHeight: 44,
      justifyContent: "center",
      alignItems: "center",
      paddingHorizontal: 4,
    },
    toggleText: {
      fontFamily: "Inter_600SemiBold",
      fontSize: fontSizes.body,
      fontWeight: "600",
      color: c.jade,
    },
    error: { fontSize: fontSizes.label, color: c["on-tint-red"] },
    hint: { fontSize: fontSizes.label, color: c.muted },
  });
}