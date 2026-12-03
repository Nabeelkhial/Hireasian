import { colors, radius, space } from "@hireasian/tokens";
import { useRouter } from "expo-router";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

export default function SessionExpiredScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();

  return (
    <View style={[styles.screen, { paddingTop: insets.top + 24, paddingBottom: insets.bottom + 24 }]}>
      <Text style={styles.title}>Session ended</Text>
      <Text style={styles.body}>
        Your session expired or your account is scheduled for deletion. Sign in again to continue —
        signing in cancels a pending deletion.
      </Text>
      <Pressable
        accessibilityRole="button"
        onPress={() => router.replace("/welcome")}
        style={styles.primary}
      >
        <Text style={styles.primaryText}>Sign in</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.paper,
    paddingHorizontal: parseInt(space.screenX, 10),
    justifyContent: "center",
    gap: 16,
  },
  title: {
    fontFamily: "SpaceGrotesk_600SemiBold",
    fontSize: 28,
    color: colors.ink,
  },
  body: { fontSize: 15, lineHeight: 23, color: colors.muted },
  primary: {
    marginTop: 8,
    height: 56,
    borderRadius: parseInt(radius.button, 10),
    backgroundColor: colors.jade,
    alignItems: "center",
    justifyContent: "center",
  },
  primaryText: { color: colors.surface, fontWeight: "600", fontSize: 16 },
});
