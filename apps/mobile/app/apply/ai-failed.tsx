import { useMemo } from "react";
import { useThemeColors, type ThemeColors } from "@/lib/theme/colors";
import { radius, space } from "@hireasian/tokens";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

export default function AiFailedScreen() {
  const colors = useThemeColors();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id?: string }>();

  return (
    <View style={[styles.screen, { paddingTop: insets.top + 24, paddingBottom: insets.bottom + 24 }]}>
      <Text style={styles.title}>AI couldn’t tailor this</Text>
      <Text style={styles.body}>
        No application credit was used. Try again, or continue with your original resume wording.
      </Text>
      <Pressable
        accessibilityRole="button"
        onPress={() => {
          if (id) router.replace({ pathname: "/apply/[id]", params: { id } });
          else router.back();
        }}
        style={styles.primary}
      >
        <Text style={styles.primaryText}>Try again</Text>
      </Pressable>
      <Pressable
        accessibilityRole="button"
        onPress={() => router.replace("/(tabs)/discover")}
        style={styles.secondary}
      >
        <Text style={styles.secondaryText}>Use original / go back</Text>
      </Pressable>
    </View>
  );
}

const makeStyles = (colors: ThemeColors) =>
  StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.paper,
    paddingHorizontal: parseInt(space.screenX, 10),
    justifyContent: "center",
    gap: 12,
  },
  title: { fontFamily: "SpaceGrotesk_600SemiBold", fontSize: 28, color: colors.ink },
  body: { fontSize: 15, lineHeight: 23, color: colors.muted, marginBottom: 8 },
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
