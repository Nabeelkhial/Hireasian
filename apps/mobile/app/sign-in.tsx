import { SignInForm } from "@/components/auth/SignInForm";
import { useThemeColors } from "@/lib/theme/colors";
import { space } from "@hireasian/tokens";
import { useRouter } from "expo-router";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { fontSizes, radii } from "@/lib/theme/type";

export default function SignInScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const theme = useThemeColors();

  return (
    <View
      style={[
        styles.screen,
        { paddingTop: insets.top + 8, backgroundColor: theme.paper },
      ]}
    >
      <View style={styles.header}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Back"
          onPress={() => router.back()}
          style={[
            styles.backBtn,
            { borderColor: theme.line, backgroundColor: theme.surface },
          ]}
        >
          <Text style={[styles.backChevron, { color: theme.ink }]}>‹</Text>
        </Pressable>
        <Text style={[styles.headerTitle, { color: theme.ink }]}>Log in</Text>
        <View style={{ width: 44 }} />
      </View>
      <ScrollView
        contentContainerStyle={[
          styles.main,
          { paddingBottom: insets.bottom + 24 },
        ]}
        keyboardShouldPersistTaps="handled"
      >
        <SignInForm />
        <Pressable
          accessibilityRole="link"
          onPress={() => router.replace("/onboarding/1")}
          style={styles.secondaryLink}
        >
          <Text style={[styles.secondaryText, { color: theme.muted }]}>
            New here? Sign up from onboarding
          </Text>
        </Pressable>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  header: {
    height: 56,
    paddingHorizontal: parseInt(space.screenX, 10),
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  backBtn: {
    width: 44,
    height: 44,
    borderRadius: radii.tag,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  backChevron: { fontSize: fontSizes.headline, lineHeight: 36, marginTop: -2 },
  headerTitle: {
    fontFamily: "Inter_600SemiBold",
    fontSize: fontSizes.lead,
    fontWeight: "600",
  },
  main: { paddingTop: 16, gap: 20 },
  secondaryLink: {
    minHeight: 44,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 8,
  },
  secondaryText: {
    fontFamily: "Inter_400Regular",
    fontSize: fontSizes.label,
    textAlign: "center",
  },
});