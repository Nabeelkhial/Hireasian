import { userFacingApiError } from "@/lib/apiErrors";
import { Button } from "@/components/ui/Button";
import { DataState } from "@/components/ui/DataState";
import { describeEmailDelivery, requestPasswordReset } from "@/lib/auth/candidateAuth";
import { isValidEmail } from "@/lib/onboarding/validation";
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

export default function ForgotPasswordScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const theme = useThemeColors();
  const styles = useThemedStyles(createStyles);
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [deliveryNote, setDeliveryNote] = useState<string | null>(null);
  const [emailOff, setEmailOff] = useState(false);

  const disabledLabel = useMemo(() => {
    if (!isValidEmail(email)) return "Add a valid email to continue";
    return null;
  }, [email]);

  const submit = async () => {
    if (disabledLabel || busy) return;
    setBusy(true);
    setDeliveryNote(null);
    try {
      const res = await requestPasswordReset(email);
      setEmailOff(res.email_delivery.status === "blocked");
      setDeliveryNote(describeEmailDelivery(res.email_delivery));
    } catch (e) {
      Alert.alert(
        "Couldn’t request reset",
        userFacingApiError(e, "Try again in a moment."),
      );
    } finally {
      setBusy(false);
    }
  };

  // Email isn't switched on yet: Google or Apple with the same verified email opens the same account.
  if (deliveryNote && emailOff) {
    return (
      <DataState
        fill
        kind="info"
        title="Reset by email isn't on yet"
        body={`Sign in with Google or Apple using ${email.trim()} to get back into your account. Your profile, saved jobs and applications are kept.`}
        actionLabel="Back to sign in"
        onAction={() => router.replace("/sign-in")}
        secondaryLabel="Use a different email"
        onSecondary={() => setDeliveryNote(null)}
      />
    );
  }

  // Lightyear / Wealthfront pattern: after sending, swap the form for a "check your email" state.
  if (deliveryNote) {
    return (
      <DataState
        fill
        kind="info"
        glyph="✉"
        title="Check your email"
        body={`If ${email.trim()} has an account, a one-time reset token is on its way. ${deliveryNote}`}
        actionLabel="Enter reset token"
        onAction={() => router.push("/reset-password")}
        secondaryLabel="Use a different email"
        onSecondary={() => setDeliveryNote(null)}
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
        <Text style={[styles.headerTitle, { color: theme.ink }]}>Reset password</Text>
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
          Forgot your password?
        </Text>
        <Text style={styles.sub}>
          Enter the email you signed up with. If it has an account, we’ll send a one-time reset
          token. For privacy we never confirm whether an email is registered.
        </Text>
        <View style={styles.field}>
          <Text style={styles.fieldLabel}>Email</Text>
          <TextInput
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
        <Button
          label={busy ? "Sending…" : disabledLabel ?? "Send reset email"}
          disabled={Boolean(disabledLabel) || busy}
          onPress={() => void submit()}
        />
        <Pressable
          accessibilityRole="link"
          onPress={() => router.push("/reset-password")}
          style={styles.tokenLink}
        >
          <Text style={[styles.tokenLinkText, { color: theme.jade }]}>
            I already have a reset token
          </Text>
        </Pressable>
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
    tokenLink: {
      minHeight: 44,
      alignItems: "center",
      justifyContent: "center",
    },
    tokenLinkText: {
      fontFamily: "Inter_600SemiBold",
      fontSize: fontSizes.body,
      fontWeight: "600",
    },
  });
}