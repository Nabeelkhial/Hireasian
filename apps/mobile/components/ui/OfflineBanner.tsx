import { useThemeColors } from "@/lib/theme/colors";
import { StyleSheet, Text } from "react-native";
import Animated, { FadeInUp } from "react-native-reanimated";

/** States table "Offline": ink bar, 36h, sits above cached content. Enter only; reduced motion handled by Reanimated. */
export function OfflineBanner({ text = "You're offline. Showing saved data." }: { text?: string }) {
  const theme = useThemeColors();
  return (
    <Animated.View
      entering={FadeInUp.duration(200)}
      style={[styles.bar, { backgroundColor: theme.ink }]}
      accessibilityRole="alert"
    >
      <Text style={[styles.text, { color: theme.paper }]}>{text}</Text>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  bar: { minHeight: 36, borderRadius: 12, marginHorizontal: 20, marginBottom: 8, justifyContent: "center", paddingHorizontal: 14 },
  text: { fontSize: 13, fontFamily: "Inter_600SemiBold", fontWeight: "600" },
});
