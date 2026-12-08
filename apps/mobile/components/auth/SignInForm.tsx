import { Button } from "@/components/ui/Button";
import { PasswordField } from "@/components/auth/PasswordField";
import { candidateFromAuth, loginCandidate } from "@/lib/auth/candidateAuth";
import { isValidEmail } from "@/lib/onboarding/validation";
import { useThemeColors, useThemedStyles, type ThemeColors } from "@/lib/theme/colors";
import { useSessionStore } from "@/stores/session";
import { space } from "@hireasian/tokens";
import { useRouter } from "expo-router";
import { useMemo, useState } from "react";
import {
  Alert,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { fontSizes, radii } from "@/lib/theme/type";

type Props = {
  title?: string;
  subtitle?: string;
  /** After successful login */
  onSuccess?: () => void;
  showForgotLink?: boolean;
  primaryLabel?: string;
};

export function SignInForm({
  title = "Welcome back",
  subtitle,
  onSuccess,
  showForgotLink = true,
  primaryLabel = "Log in",
}: Props) {
  const theme = useThemeColors();
  const styles = useThemedStyles(createStyles);
  const router = useRouter();
  const setSession = useSessionStore((s) => s.setSession);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);

  const disabledLabel = useMemo(() => {
    if (!isValidEmail(email)) return "Add a valid email to continue";
    if (!password) return "Add your password to continue";
    return null;
  }, [email, password]);

  const submit = async () => {
    if (disabledLabel || busy) return;
    setBusy(true);
    try {
      const result = await loginCandidate({ email, password });
      if (result.kind === "employer") {
        router.replace("/employer-web");
        return;
      }
      if (result.kind === "error") {
        Alert.alert("Couldn’t sign in", result.message);
        return;
      }
      const candidate = candidateFromAuth(result.auth);
      await setSession(result.auth.access_token, candidate, result.auth.refresh_token);
      if (onSuccess) onSuccess();
      else router.replace("/(tabs)");
    } catch (e) {
      Alert.alert(
        "Couldn’t sign in",
        e instanceof Error ? e.message : "Check the API is running, then try again.",
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={styles.wrap}>
      <Text accessibilityRole="header" style={styles.title}>
        {title}
      </Text>
      {subtitle ? <Text style={styles.sub}>{subtitle}</Text> : null}
      <View style={styles.field}>
        <Text style={styles.fieldLabel}>Email</Text>
        <TextInput
          testID="sign-in-email"
          accessibilityLabel="Email"
          placeholder="you@example.com"
          placeholderTextColor={theme.muted}
          style={styles.input}
          value={email}
          onChangeText={setEmail}
          keyboardType="email-address"
          autoCapitalize="none"
          autoComplete="email"
        />
      </View>
      <PasswordField
        testID="sign-in-password"
        label="Password"
        value={password}
        onChangeText={setPassword}
        placeholder="Your password"
      />
      {showForgotLink ? (
        <Pressable
          accessibilityRole="link"
          onPress={() => router.push("/forgot-password")}
          style={styles.forgot}
        >
          <Text style={styles.forgotText}>Forgot password?</Text>
        </Pressable>
      ) : null}
      <Button
        testID="sign-in-submit"
        label={busy ? "Signing in…" : disabledLabel ?? primaryLabel}
        disabled={Boolean(disabledLabel) || busy}
        onPress={() => void submit()}
      />
      <Text style={styles.oauthNote}>
        Google and Apple Sign In are not connected in this build.
      </Text>
    </View>
  );
}

function createStyles(c: ThemeColors) {
  return StyleSheet.create({
    wrap: {
      gap: 16,
      paddingHorizontal: parseInt(space.screenX, 10),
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
    forgot: {
      alignSelf: "flex-start",
      minHeight: 44,
      justifyContent: "center",
    },
    forgotText: {
      fontFamily: "Inter_600SemiBold",
      fontSize: fontSizes.body,
      fontWeight: "600",
      color: c.jade,
    },
    oauthNote: {
      fontFamily: "Inter_400Regular",
      fontSize: fontSizes.small,
      lineHeight: 19,
      color: c.muted,
      textAlign: "center",
    },
  });
}