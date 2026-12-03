import { capture } from "@/lib/analytics";
import { colors, radius, space } from "@hireasian/tokens";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useRouter } from "expo-router";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

const PREF_KEY = "hireasian.notif.allowed.v1";

export default function NotificationsPermissionScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();

  return (
    <View style={[styles.screen, { paddingTop: insets.top + 24, paddingBottom: insets.bottom + 24 }]}>
      <Text style={styles.title}>Stay on top of matches</Text>
      <Text style={styles.body}>
        We’ll ask the OS for notification permission only after you allow it here. Matches, replies,
        and application reminders — never spam. Expo Push tokens wire before store launch.
      </Text>
      <Pressable
        accessibilityRole="button"
        onPress={() => {
          void (async () => {
            await AsyncStorage.setItem(PREF_KEY, "1");
            capture("notif_permission_accepted", {});
            router.replace("/notifications");
          })();
        }}
        style={styles.primary}
      >
        <Text style={styles.primaryText}>Allow notifications</Text>
      </Pressable>
      <Pressable
        accessibilityRole="button"
        onPress={() => {
          void (async () => {
            await AsyncStorage.setItem(PREF_KEY, "0");
            capture("notif_permission_declined", {});
            router.replace("/notifications");
          })();
        }}
        style={styles.secondary}
      >
        <Text style={styles.secondaryText}>Not now</Text>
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
    gap: 12,
  },
  title: {
    fontFamily: "SpaceGrotesk_600SemiBold",
    fontSize: 28,
    color: colors.ink,
  },
  body: { fontSize: 15, lineHeight: 23, color: colors.muted, marginBottom: 12 },
  primary: {
    height: 56,
    borderRadius: parseInt(radius.button, 10),
    backgroundColor: colors.jade,
    alignItems: "center",
    justifyContent: "center",
  },
  primaryText: { color: colors.surface, fontWeight: "600", fontSize: 16 },
  secondary: {
    height: 56,
    borderRadius: parseInt(radius.button, 10),
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.surface,
    alignItems: "center",
    justifyContent: "center",
  },
  secondaryText: { color: colors.ink, fontWeight: "600", fontSize: 16 },
});
