import { EnterUp } from "@/components/job/EnterUp";
import { Button } from "@/components/ui/Button";
import { storeBillingEnabled } from "@/lib/billing/honesty";
import { useThemeColors, type ThemeColors } from "@/lib/theme/colors";
import { space } from "@hireasian/tokens";
import { useRouter } from "expo-router";
import { useMemo } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { fontSizes, radii } from "@/lib/theme/type";

/**
 * SPaymentFailed — calm failure state. Never implies a charge happened, and never
 * claims live store billing unless it is enabled.
 */
export default function PaymentFailedScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const theme = useThemeColors();
  const styles = useMemo(() => makeStyles(theme), [theme]);

  const reassurance = storeBillingEnabled()
    ? "If your store shows a charge, it will be refunded or confirmed by the store — your plan updates once the purchase is verified. Your account, profile and saved jobs are untouched."
    : "Store billing is not live in this build, so nothing was charged. Your account, profile and saved jobs are untouched.";

  return (
    <View
      style={[
        styles.screen,
        { paddingTop: insets.top + 24, paddingBottom: Math.max(insets.bottom, 16) + 16 },
      ]}
    >
      <ScrollView
        style={styles.flex}
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
      >
        <EnterUp style={styles.body}>
          <View
            accessible
            accessibilityRole="image"
            accessibilityLabel="Payment didn’t go through"
            style={styles.badge}
          >
            <Text style={styles.badgeMark}>!</Text>
          </View>
          <Text style={styles.kicker}>Payment</Text>
          <Text accessibilityRole="header" style={styles.title}>
            That didn’t go through
          </Text>
          <Text style={styles.sub}>
            The payment couldn’t be completed. This can happen if a card was declined, the store
            timed out, or the connection dropped. You can try again whenever you’re ready.
          </Text>
        </EnterUp>

        <EnterUp delayMs={100} style={styles.note}>
          <Text style={styles.noteText}>{reassurance}</Text>
        </EnterUp>
      </ScrollView>

      <View style={styles.footer}>
        <Button label="Try again" onPress={() => router.replace("/paywall")} />
        <Button
          label="Continue with free features"
          variant="secondary"
          onPress={() => router.replace("/(tabs)")}
        />
        <Pressable
          accessibilityRole="link"
          accessibilityLabel="Billing help in settings"
          onPress={() => router.push("/settings")}
          style={styles.helpLink}
        >
          <Text style={styles.helpText}>Billing help in Settings</Text>
        </Pressable>
      </View>
    </View>
  );
}

const makeStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    screen: {
      flex: 1,
      paddingHorizontal: parseInt(space.screenX, 10),
      backgroundColor: theme.paper,
    },
    flex: { flex: 1 },
    scroll: { gap: 20, paddingBottom: 16, paddingTop: 24 },
    body: { gap: 12, flexShrink: 0 },
    badge: {
      width: 64,
      height: 64,
      borderRadius: radii.tag,
      backgroundColor: theme["tint-amber"],
      alignItems: "center",
      justifyContent: "center",
      marginBottom: 8,
    },
    badgeMark: {
      fontFamily: "SpaceGrotesk_700Bold",
      fontSize: fontSizes.headline,
      color: theme["on-tint-amber"],
    },
    kicker: {
      fontSize: fontSizes.label,
      fontWeight: "600",
      letterSpacing: 0.96,
      textTransform: "uppercase",
      color: theme.muted,
    },
    title: {
      fontFamily: "SpaceGrotesk_600SemiBold",
      fontSize: fontSizes.headline,
      fontWeight: "600",
      letterSpacing: -0.4,
      lineHeight: 34,
      color: theme.ink,
    },
    sub: { fontFamily: "Inter_400Regular", fontSize: fontSizes.body, lineHeight: 22, color: theme.muted },
    note: {
      padding: 14,
      borderRadius: radii.button,
      backgroundColor: theme.surface,
      borderWidth: 1,
      borderColor: theme.line,
      flexShrink: 0,
    },
    noteText: { fontSize: fontSizes.small, lineHeight: 20, color: theme.muted },
    footer: { gap: 10, flexShrink: 0 },
    helpLink: { minHeight: 44, alignItems: "center", justifyContent: "center" },
    helpText: { fontSize: fontSizes.body, fontWeight: "600", color: theme.muted, textDecorationLine: "underline" },
  });
