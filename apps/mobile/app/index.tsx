import { useThemeColors } from "@/lib/theme/colors";
import { Redirect, useRouter } from "expo-router";
import { useEffect } from "react";
import { View } from "react-native";

/**
 * Root entry. Expo Router <Redirect> alone can leave a blank "index" shell on web
 * for a beat (MOB-01). Also call replace() so cold loads land on /welcome reliably.
 */
export default function Index() {
  const router = useRouter();
  const theme = useThemeColors();

  useEffect(() => {
    router.replace("/welcome");
  }, [router]);

  return (
    <View style={{ flex: 1, backgroundColor: theme.paper }} accessibilityLabel="Loading OpenJobClaw">
      <Redirect href="/welcome" />
    </View>
  );
}
