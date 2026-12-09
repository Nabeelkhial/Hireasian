import { userFacingApiError } from "@/lib/apiErrors";
import { Button } from "@/components/ui/Button";
import { DataState } from "@/components/ui/DataState";
import { PasswordField } from "@/components/auth/PasswordField";
import { confirmPasswordReset } from "@/lib/auth/candidateAuth";
import { passwordContinueLabel } from "@/lib/auth/passwordPolicy";
import { useThemeColors, useThemedStyles, type ThemeColors } from "@/lib/theme/colors";
import { space } from "@hireasian/tokens";
import { useRouter } from "expo-router";
import { useMemo, useState } from "react";
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { fontSizes, radii } from "@/lib/theme/type";

export default function ResetPasswordScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const theme = useThemeColors();
  const styles = useThemedStyles(createStyles);
  const [token, setToken] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [doneMessage, setDoneMessage] = useState<string | null>(null);

  const disabledLabel = useMemo(() => {
    if (!token.trim()) return "Paste your reset token to continue";
    return passwordContinueLabel(password);
  }, [token, password]);

  const submit = async () => {
    if (disabledLabel || busy) return;
    setBusy(true);
    try {
      const res = await confirmPasswordReset(token, password);
      setDoneMessage(res.message);
    } catch (e) {
      Alert.alert(
        "Couldn’t reset password",
        userFacingApiError(e, "Check the token and try again."),
      );
    } finally {
      setBusy(false);
    }
  };

  if (doneMessage) {
    return (
      <DataState
        fill
        kind="empty"
        glyph="✓"
        title="Password updated"
        body={doneMessage}
        actionLabel="Sign in"
        onAction={() => router.replace("/sign-in")}
      />
    );
  }

  return (
    <View
      style={[
        styles.screen,
        { paddingTop: insets.top + 8, backgroundColor: theme.paper },
      ]}
    >
      <View style={styles.header}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Back"
          onPress={() => router.back()}
          style={[
            styles.backBtn,
            { borderColor: theme.line, backgroundColor: theme.surface },
          ]}
        >
          <Text style={[styles.backChevron, { color: theme.ink }]}>‹</Text>
        </Pressable>
        <Text style={[styles.headerTitle, { color: theme.ink }]}>New password</Text>
        <View style={{ width: 44 }} />
      </View>
      <ScrollView
        contentContainerStyle={[
          styles.main,
          { paddingBottom: insets.bottom + 24 },
        ]}
        keyboardShouldPersistTaps="handled"
      >
        <Text accessibilityRole="header" style={styles.title}>
          Choose a new password
        </Text>
        <Text style={styles.sub}>
          Paste the one-time token from your reset email. Tokens expire after one hour.
        </Text>
        <View style={styles.field}>
          <Text style={styles.fieldLabel}>Reset token</Text>
          <TextInput
            accessibilityLabel="Reset token"
            placeholder="Token from email"
            placeholderTextColor={theme.muted}
            style={styles.input}
            value={token}
            onChangeText={setToken}
            autoCapitalize="none"
            autoCorrect={false}
          />
        </View>
        <PasswordField
          label="New password"
          value={password}
          onChangeText={setPassword}
          showStrength
          placeholder="At least 8 characters"
        />
        <Button
          label={busy ? "Updating…" : disabledLabel ?? "Update password"}
          disabled={Boolean(disabledLabel) || busy}
          onPress={() => void submit()}
        />
      </ScrollView>
    </View>
  );
}

function createStyles(c: ThemeColors) {
  return StyleSheet.create({
    screen: { flex: 1 },
    header: {
      height: 56,
      paddingHorizontal: parseInt(space.screenX, 10),
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
    },
    backBtn: {
      width: 44,
      height: 44,
      borderRadius: radii.tag,
      borderWidth: 1,
      alignItems: "center",
      justifyContent: "center",
    },
    backChevron: { fontSize: fontSizes.headline, lineHeight: 36, marginTop: -2 },
    headerTitle: {
      fontFamily: "Inter_600SemiBold",
      fontSize: fontSizes.lead,
      fontWeight: "600",
      color: c.ink,
    },
    main: {
      paddingHorizontal: parseInt(space.screenX, 10),
      paddingTop: 16,
      gap: 16,
    },
    title: {
      fontFamily: "SpaceGrotesk_600SemiBold",
      fontSize: fontSizes.headline,
      fontWeight: "600",
      color: c.ink,
    },
    sub: {
      fontFamily: "Inter_400Regular",
      fontSize: fontSizes.body,
      lineHeight: 22,
      color: c.muted,
      marginTop: -8,
    },
    field: { gap: 8 },
    fieldLabel: {
      fontFamily: "Inter_600SemiBold",
      fontSize: fontSizes.body,
      fontWeight: "600",
      color: c.ink,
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
  });
}