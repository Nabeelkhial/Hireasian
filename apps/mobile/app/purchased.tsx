import { EnterUp } from "@/components/job/EnterUp";
import { Button } from "@/components/ui/Button";
import { allowQaEntitlements, storeBillingEnabled } from "@/lib/billing/honesty";
import { useThemeColors } from "@/lib/theme/colors";
import { useSessionStore } from "@/stores/session";
import { fontSize, space } from "@hireasian/tokens";
import { useLocalSearchParams, useRouter } from "expo-router";
import { StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

/**
 * Lightweight success after lab/store activate — never invents a fake IAP receipt.
 */
export default function PurchasedScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const theme = useThemeColors();
  const { plan } = useLocalSearchParams<{ plan?: string }>();
  const candidate = useSessionStore((s) => s.candidate);
  const planLabel = (plan || candidate?.plan || "your plan").toString();
  const cap = candidate?.applications_daily_cap ?? 0;
  const honesty = storeBillingEnabled()
    ? "Your store subscription is active for this account."
    : allowQaEntitlements()
      ? "Lab entitlement activated — not a real App Store or Play purchase."
      : "Plan status refreshed from your account.";

  return (
    <View
      style={[
        styles.screen,
        {
          paddingTop: insets.top + 24,
          paddingBottom: Math.max(insets.bottom, 16) + 16,
          backgroundColor: theme.paper,
        },
      ]}
    >
      <EnterUp style={styles.body}>
        <Text style={[styles.kicker, { color: theme.jade }]}>You’re set</Text>
        <Text style={[styles.title, { color: theme.ink }]}>
          {planLabel.charAt(0).toUpperCase() + planLabel.slice(1)} is active
        </Text>
        <Text style={[styles.sub, { color: theme.muted }]}>
          {honesty}
          {cap > 0
            ? ` You can prepare up to ${cap} applications a day with this plan.`
            : ""}{" "}
          Fit scores stay skills-based — never a chance of getting hired.
        </Text>
      </EnterUp>

      <View style={styles.footer}>
        <Button
          label="Continue to Discover"
          onPress={() => router.replace("/(tabs)/discover")}
        />
        <Button
          label="Prepare an application"
          variant="secondary"
          onPress={() => router.replace("/(tabs)/saved")}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    paddingHorizontal: parseInt(space.screenX, 10),
    justifyContent: "space-between",
  },
  body: { gap: 12, paddingTop: 48 },
  kicker: {
    fontSize: 12,
    fontWeight: "600",
    letterSpacing: 0.96,
    textTransform: "uppercase",
  },
  title: {
    fontFamily: "SpaceGrotesk_600SemiBold",
    fontSize: parseInt(fontSize.headline, 10),
    fontWeight: "600",
    letterSpacing: -0.4,
    lineHeight: 34,
  },
  sub: {
    fontFamily: "Inter_400Regular",
    fontSize: 15,
    lineHeight: 22,
  },
  footer: { gap: 10 },
});
