import { SignInForm } from "@/components/auth/SignInForm";
import { useThemeColors } from "@/lib/theme/colors";
import { useRouter } from "expo-router";
import { ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

export default function SessionExpiredScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const theme = useThemeColors();

  return (
    <View
      style={[
        styles.screen,
        {
          paddingTop: insets.top + 24,
          paddingBottom: insets.bottom + 24,
          backgroundColor: theme.paper,
        },
      ]}
    >
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.scroll}>
        <SignInForm
          title="Session ended"
          subtitle="Your session expired or your account is scheduled for deletion. Sign in again to continue — signing in cancels a pending deletion."
          primaryLabel="Sign in"
          onSuccess={() => router.replace("/(tabs)")}
        />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  scroll: { flexGrow: 1, justifyContent: "center", paddingVertical: 16 },
});