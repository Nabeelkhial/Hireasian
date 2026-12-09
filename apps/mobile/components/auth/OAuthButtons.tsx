import { Button } from "@/components/ui/Button";
import { candidateFromAuth } from "@/lib/auth/candidateAuth";
import { oauthConfigured, signInWithProvider, type OAuthProvider } from "@/lib/auth/oauth";
import { useSessionStore } from "@/stores/session";
import { useRouter } from "expo-router";
import { useState } from "react";
import { Alert, Platform, View } from "react-native";

/** "Continue with Apple / Google". Renders nothing until EXPO_PUBLIC_SUPABASE_URL is set. */
export function OAuthButtons({ onSuccess }: { onSuccess?: () => void }) {
  const router = useRouter();
  const setSession = useSessionStore((s) => s.setSession);
  const [busy, setBusy] = useState<OAuthProvider | null>(null);
  if (!oauthConfigured) return null;

  const go = async (provider: OAuthProvider) => {
    if (busy) return;
    setBusy(provider);
    try {
      const auth = await signInWithProvider(provider);
      if (!auth) return;
      await setSession(auth.access_token, candidateFromAuth(auth), auth.refresh_token);
      if (onSuccess) onSuccess();
      else router.replace("/(tabs)");
    } catch (e) {
      Alert.alert("Couldn’t sign in", e instanceof Error ? e.message : "Try again in a moment.");
    } finally {
      setBusy(null);
    }
  };

  // Apple first on iOS (App Review expects it at least as prominent as other providers).
  const order: OAuthProvider[] = Platform.OS === "ios" ? ["apple", "google"] : ["google", "apple"];
  return (
    <View style={{ gap: 10 }}>
      {order.map((p) => (
        <Button
          key={p}
          testID={`oauth-${p}`}
          variant="secondary"
          label={p === "apple" ? "Continue with Apple" : "Continue with Google"}
          loading={busy === p}
          disabled={Boolean(busy)}
          onPress={() => void go(p)}
        />
      ))}
    </View>
  );
}
