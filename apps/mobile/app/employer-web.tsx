import { LogoMark } from "@/components/brand/LogoMark";
import { Button } from "@/components/ui/Button";
import { employerWebLoginUrl } from "@/lib/auth/employer-gate";
import { colors, fontSize, space } from "@hireasian/tokens";
import { useRouter } from "expo-router";
import * as WebBrowser from "expo-web-browser";
import { StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

/**
 * Employer accounts are managed on the HireAsian web app.
 * This screen is a gate — not an employer product surface.
 */
export default function EmployerWebGateScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const openWeb = async () => {
    await WebBrowser.openBrowserAsync(employerWebLoginUrl());
  };

  return (
    <View
      style={[
        styles.screen,
        {
          paddingTop: Math.max(insets.top, 12) + 24,
          paddingBottom: insets.bottom + 24,
        },
      ]}
    >
      <View style={styles.brandRow}>
        <LogoMark />
        <Text style={styles.wordmark}>HireAsian</Text>
      </View>

      <View style={styles.body}>
        <Text style={styles.eyebrow}>For hiring teams</Text>
        <Text style={styles.title}>Employer tools live on the web</Text>
        <Text style={styles.copy}>
          This mobile app is for candidates. Company profiles, jobs, pipelines, and interviews are
          managed in the HireAsian web application — your employer account is unchanged.
        </Text>
      </View>

      <View style={styles.actions}>
        <Button label="Open employer web app" variant="primary" onPress={() => void openWeb()} />
        <Button
          label="Continue as a candidate"
          variant="secondary"
          onPress={() => router.replace("/welcome")}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.paper,
    paddingHorizontal: parseInt(space.screenX, 10),
  },
  brandRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  wordmark: {
    fontFamily: "SpaceGrotesk_700Bold",
    fontSize: 20,
    color: colors.ink,
  },
  body: {
    flex: 1,
    justifyContent: "center",
    gap: 12,
  },
  eyebrow: {
    fontFamily: "Inter_500Medium",
    fontSize: parseInt(fontSize.label, 10) || 12,
    color: colors.jade,
    letterSpacing: 0.4,
    textTransform: "uppercase",
  },
  title: {
    fontFamily: "SpaceGrotesk_700Bold",
    fontSize: parseInt(fontSize.title, 10) || 28,
    color: colors.ink,
    lineHeight: 34,
  },
  copy: {
    fontFamily: "Inter_400Regular",
    fontSize: parseInt(fontSize.body, 10) || 16,
    color: colors.muted,
    lineHeight: 24,
  },
  actions: {
    gap: 12,
  },
});
