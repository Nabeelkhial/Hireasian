import { LiveProvider } from "@/lib/live/LiveProvider";
import { ToastHost } from "@/components/ui/Toast";
import {
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
} from "@expo-google-fonts/inter";
import {
  SpaceGrotesk_600SemiBold,
  SpaceGrotesk_700Bold,
} from "@expo-google-fonts/space-grotesk";
import { BrandLoader } from "@/components/brand/BrandLoader";
import { useThemeColors } from "@/lib/theme/colors";
import { useSessionStore } from "@/stores/session";
import { useFonts } from "expo-font";
import { Stack, useRouter } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { useEffect } from "react";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import "react-native-reanimated";

export { ErrorBoundary } from "expo-router";

/** Prefer welcome over a blank index shell on web cold start (MOB-01). */
export const unstable_settings = {
  initialRouteName: "welcome",
};

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const theme = useThemeColors();
  const hydrate = useSessionStore((s) => s.hydrate);
  const hydrated = useSessionStore((s) => s.hydrated);
  const pendingEmployerGate = useSessionStore((s) => s.pendingEmployerGate);
  const clearEmployerGate = useSessionStore((s) => s.clearEmployerGate);
  const router = useRouter();
  const [loaded, error] = useFonts({
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    SpaceGrotesk_600SemiBold,
    SpaceGrotesk_700Bold,
  });

  useEffect(() => {
    if (error) throw error;
  }, [error]);

  useEffect(() => {
    void hydrate();
  }, [hydrate]);

  useEffect(() => {
    // Hand off from OS splash to branded OpenJobClaw motion ASAP.
    void SplashScreen.hideAsync();
  }, []);

  useEffect(() => {
    if (!hydrated || !pendingEmployerGate) return;
    clearEmployerGate();
    router.replace("/employer-web");
  }, [hydrated, pendingEmployerGate, clearEmployerGate, router]);

  if (!loaded || !hydrated) {
    return (
      <BrandLoader
        variant="splash"
        label={loaded ? "Preparing your workspace…" : "Loading OpenJobClaw…"}
      />
    );
  }

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: theme.paper },
          headerTintColor: theme.ink,
          contentStyle: { backgroundColor: theme.paper },
        }}
      >
        <Stack.Screen name="index" options={{ headerShown: false }} />
        <Stack.Screen name="welcome" options={{ headerShown: false }} />
        <Stack.Screen name="sign-in" options={{ headerShown: false }} />
        <Stack.Screen name="forgot-password" options={{ headerShown: false }} />
        <Stack.Screen name="reset-password" options={{ headerShown: false }} />
        <Stack.Screen name="employer-web" options={{ headerShown: false }} />
        <Stack.Screen
          name="onboarding/[step]"
          // Slide direction follows intent: Back enters from the left, Next from the right.
          options={({ route }) => ({
            headerShown: false,
            animation:
              (route.params as { dir?: string } | undefined)?.dir === "back"
                ? "slide_from_left"
                : "slide_from_right",
          })}
        />
        <Stack.Screen name="resume/index" options={{ headerShown: false }} />
        <Stack.Screen name="resume/review" options={{ headerShown: false }} />
        <Stack.Screen name="resume/templates" options={{ headerShown: false }} />
        <Stack.Screen name="resume/builder" options={{ headerShown: false }} />
        <Stack.Screen name="resume/preview" options={{ headerShown: false }} />
        <Stack.Screen name="resume/intelligence" options={{ headerShown: false }} />
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="ui" options={{ headerShown: false }} />
        <Stack.Screen name="job/[id]" options={{ headerShown: false }} />
        <Stack.Screen name="job/resume-analysis/[id]" options={{ headerShown: false }} />
        <Stack.Screen name="job/resume-tailor/[id]" options={{ headerShown: false }} />
        <Stack.Screen name="career-potential/index" options={{ headerShown: false }} />
        <Stack.Screen name="career-potential/pathway/[id]" options={{ headerShown: false }} />
        <Stack.Screen name="career-potential/plan/[id]" options={{ headerShown: false }} />
        <Stack.Screen name="career-potential/history" options={{ headerShown: false }} />
        <Stack.Screen name="apply/[id]" options={{ headerShown: false, presentation: "modal" }} />
        <Stack.Screen
          name="apply/preview/[id]"
          options={{ headerShown: false, presentation: "modal" }}
        />
        <Stack.Screen
          name="apply/assisted/[id]"
          options={{ headerShown: false, presentation: "fullScreenModal" }}
        />
        <Stack.Screen name="paywall" options={{ headerShown: false, presentation: "modal" }} />
        <Stack.Screen name="purchased" options={{ headerShown: false, presentation: "modal" }} />
        <Stack.Screen
          name="payment-failed"
          options={{ headerShown: false, presentation: "modal" }}
        />
        <Stack.Screen name="career/mock-interview" options={{ headerShown: false }} />
        <Stack.Screen name="autonomous-apply/index" options={{ headerShown: false }} />
        <Stack.Screen name="autonomous-apply/consent" options={{ headerShown: false }} />
        <Stack.Screen name="autonomous-apply/queue" options={{ headerShown: false }} />
        <Stack.Screen name="autonomous-apply/campaigns" options={{ headerShown: false }} />
        <Stack.Screen name="settings" options={{ headerShown: false }} />
        <Stack.Screen name="session-expired" options={{ headerShown: false }} />
        <Stack.Screen name="notifications" options={{ headerShown: false }} />
        <Stack.Screen name="notifications-permission" options={{ headerShown: false }} />
        <Stack.Screen name="application/[id]" options={{ headerShown: false }} />
        <Stack.Screen name="job/closed" options={{ headerShown: false, presentation: "modal" }} />
        <Stack.Screen name="job/report" options={{ headerShown: false, presentation: "modal" }} />
        <Stack.Screen name="apply/ai-failed" options={{ headerShown: false, presentation: "modal" }} />
      </Stack>
      <ToastHost />
      <LiveProvider />
    </GestureHandlerRootView>
  );
}
