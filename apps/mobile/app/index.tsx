import { colors } from "@hireasian/tokens";
import { Redirect, useRouter } from "expo-router";
import { useEffect } from "react";
import { View } from "react-native";

/**
 * Root entry. Expo Router <Redirect> alone can leave a blank "index" shell on web
 * for a beat (MOB-01). Also call replace() so cold loads land on /welcome reliably.
 */
export default function Index() {
  const router = useRouter();

  useEffect(() => {
    router.replace("/welcome");
  }, [router]);

  return (
    <View style={{ flex: 1, backgroundColor: colors.paper }} accessibilityLabel="Loading HireAsian">
      <Redirect href="/welcome" />
    </View>
  );
}
