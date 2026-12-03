import { colors, radius, space } from "@hireasian/tokens";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

export default function JobClosedScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { title } = useLocalSearchParams<{ title?: string }>();

  return (
    <View style={[styles.screen, { paddingTop: insets.top + 24, paddingBottom: insets.bottom + 24 }]}>
      <Text style={styles.title}>This job is closed</Text>
      <Text style={styles.body}>
        {title
          ? `${title} is no longer open. Head back to Discover for fresh matches.`
          : "This role is no longer open. Head back to Discover for fresh matches."}
      </Text>
      <Pressable
        accessibilityRole="button"
        onPress={() => router.replace("/(tabs)/discover")}
        style={styles.primary}
      >
        <Text style={styles.primaryText}>Back to Discover</Text>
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
  title: { fontFamily: "SpaceGrotesk_600SemiBold", fontSize: 28, color: colors.ink },
  body: { fontSize: 15, lineHeight: 23, color: colors.muted },
  primary: {
    height: 56,
    borderRadius: parseInt(radius.button, 10),
    backgroundColor: colors.jade,
    alignItems: "center",
    justifyContent: "center",
  },
  primaryText: { color: colors.surface, fontWeight: "600", fontSize: 16 },
});
