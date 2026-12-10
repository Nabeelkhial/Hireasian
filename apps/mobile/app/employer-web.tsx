import { LogoMark } from "@/components/brand/LogoMark";
import { Button } from "@/components/ui/Button";
import { employerWebLoginUrl } from "@/lib/auth/employer-gate";
import { useThemeColors, type ThemeColors } from "@/lib/theme/colors";
import { space } from "@hireasian/tokens";
import { useRouter } from "expo-router";
import * as WebBrowser from "expo-web-browser";
import { useMemo } from "react";
import { StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { fontSizes } from "@/lib/theme/type";

/**
 * Employer accounts are managed on the OpenJobClaw web app.
 * This screen is a gate — not an employer product surface.
 */
export default function EmployerWebGateScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const theme = useThemeColors();
  const styles = useMemo(() => makeStyles(theme), [theme]);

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
        <Text style={styles.wordmark}>OpenJobClaw</Text>
      </View>

      <View style={styles.body}>
        <Text style={styles.eyebrow}>For hiring teams</Text>
        <Text style={styles.title}>Employer tools live on the web</Text>
        <Text style={styles.copy}>
          This mobile app is for candidates. Company profiles, jobs, pipelines, and interviews are
          managed in the OpenJobClaw web application — your employer account is unchanged.
        </Text>
      </View>

      <View style={styles.actions}>
        <Button
          testID="employer-web-open"
          label="Open employer web app"
          variant="primary"
          onPress={() => void openWeb()}
        />
        <Button
          testID="employer-web-candidate"
          label="Continue as a candidate"
          variant="secondary"
          onPress={() => router.replace("/welcome")}
        />
      </View>
    </View>
  );
}

const makeStyles = (theme: ThemeColors) =>
  StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: theme.paper,
    paddingHorizontal: parseInt(space.screenX, 10),
  },
  brandRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  wordmark: {
    fontFamily: "SpaceGrotesk_700Bold",
    fontSize: fontSizes.heading,
    color: theme.ink,
  },
  body: {
    flex: 1,
    justifyContent: "center",
    gap: 12,
  },
  eyebrow: {
    fontFamily: "Inter_500Medium",
    fontSize: fontSizes.label,
    color: theme.jade,
    letterSpacing: 0.4,
    textTransform: "uppercase",
  },
  title: {
    fontFamily: "SpaceGrotesk_700Bold",
    fontSize: fontSizes.title,
    color: theme.ink,
    lineHeight: 34,
  },
  copy: {
    fontFamily: "Inter_400Regular",
    fontSize: fontSizes.body,
    color: theme.muted,
    lineHeight: 24,
  },
  actions: {
    gap: 12,
  },
  });
