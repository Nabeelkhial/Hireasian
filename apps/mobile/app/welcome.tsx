import { LogoMark } from "@/components/brand/LogoMark";
import { Button } from "@/components/ui/Button";
import { WelcomeDeck } from "@/components/welcome/WelcomeDeck";
import { LANGUAGES } from "@/lib/onboarding/countries";
import { useThemeColors } from "@/lib/theme/colors";
import { useOnboardingStore } from "@/stores/onboarding";
import { colors, space } from "@hireasian/tokens";
import * as Haptics from "expo-haptics";
import { useRouter } from "expo-router";
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { fontSizes, radii } from "@/lib/theme/type";

export default function WelcomeScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const theme = useThemeColors();
  const language = useOnboardingStore((s) => s.language);
  const setLanguage = useOnboardingStore((s) => s.setLanguage);

  const goOnboarding = () => {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => undefined);
    router.push("/onboarding/1");
  };

  return (
    <ScrollView
      style={[styles.screen, { backgroundColor: theme.paper }]}
      contentContainerStyle={[
        styles.content,
        { paddingTop: Math.max(insets.top, 12) + 12, paddingBottom: insets.bottom + 24 },
      ]}
    >
      <View style={styles.topRow}>
        <LogoMark />
        <Text style={[styles.wordmark, { color: theme.ink }]}>HireAsian</Text>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.langScroll}
          contentContainerStyle={styles.langRow}
        >
          {LANGUAGES.map((lang) => {
            const active = lang === language;
            return (
              <Pressable
                key={lang}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
                onPress={() => setLanguage(lang)}
                style={[
                  styles.langChip,
                  {
                    borderColor: active ? theme.jade : theme.line,
                    backgroundColor: active ? theme["tint-green"] : theme.surface,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.langText,
                    { color: active ? theme["jade-dark"] : theme.ink },
                    active && styles.langTextActive,
                  ]}
                >
                  {lang}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      <WelcomeDeck />

      <Text style={[styles.headline, { color: theme.ink }]}>
        Find work{"\n"}that fits you.
      </Text>
      <Text style={[styles.sub, { color: theme.muted }]}>
        Global roles, one at a time — London to Singapore to Remote. Every match
        explained. Every application approved by you.
      </Text>

      <View style={styles.ctaBlock}>
        <Button testID="welcome-get-started" label="Get started" variant="primary" onPress={goOnboarding} />
        <Text style={[styles.oauthNote, { color: theme.muted }]}>
          Google and Apple Sign In are not connected in this build. Continue with
          email onboarding.
        </Text>
        <Pressable
          testID="welcome-sign-in-link"
          accessibilityRole="link"
          onPress={() => router.push("/sign-in")}
          style={styles.accountLink}
        >
          <Text style={[styles.accountLinkText, { color: theme.ink }]}>
            I already have an account
          </Text>
        </Pressable>
        <Pressable
          testID="welcome-employer-web-link"
          accessibilityRole="link"
          accessibilityLabel="Hiring teams — open employer web information"
          onPress={() => router.push("/employer-web")}
          style={styles.accountLink}
        >
          <Text style={[styles.employerLinkText, { color: theme.muted }]}>
            Hiring? Manage roles on the web
          </Text>
        </Pressable>
        <Text style={[styles.legal, { color: theme.muted }]}>
          By continuing you agree to the Terms and Privacy Policy.
        </Text>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.paper },
  content: {
    paddingHorizontal: parseInt(space.screenX, 10),
    flexGrow: 1,
  },
  topRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    minHeight: 44,
    flexWrap: "wrap",
  },
  wordmark: {
    fontFamily: "SpaceGrotesk_700Bold",
    fontSize: fontSizes.heading,
    letterSpacing: -0.6,
    color: colors.ink,
    fontWeight: "700",
  },
  langScroll: { flexGrow: 0, maxWidth: "100%" },
  langRow: { gap: 6, alignItems: "center" },
  langChip: {
    height: 36,
    paddingHorizontal: 10,
    borderRadius: radii.tag,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.surface,
    justifyContent: "center",
  },
  langChipActive: {
    borderColor: colors.jade,
    backgroundColor: colors["tint-green"],
  },
  langText: {
    fontFamily: "Inter_500Medium",
    fontSize: fontSizes.small,
    color: colors.ink,
  },
  langTextActive: {
    color: colors["jade-dark"],
    fontWeight: "600",
  },
  headline: {
    marginTop: 28,
    fontFamily: "SpaceGrotesk_600SemiBold",
    fontSize: fontSizes.display,
    lineHeight: 36,
    letterSpacing: -1,
    fontWeight: "600",
    color: colors.ink,
  },
  sub: {
    marginTop: 10,
    fontFamily: "Inter_400Regular",
    fontSize: fontSizes.body,
    lineHeight: 22,
    color: colors.muted,
  },
  valueList: { marginTop: 20, gap: 10 },
  valueCard: {
    padding: 16,
    borderRadius: radii.button,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
    gap: 4,
  },
  valueTitle: {
    fontFamily: "Inter_600SemiBold",
    fontSize: fontSizes.body,
    fontWeight: "600",
    color: colors.ink,
  },
  valueBody: {
    fontFamily: "Inter_400Regular",
    fontSize: fontSizes.small,
    lineHeight: 19,
    color: colors.muted,
  },
  ctaBlock: {
    marginTop: "auto",
    paddingTop: 16,
    gap: 10,
  },
  oauthNote: {
    fontFamily: "Inter_400Regular",
    fontSize: fontSizes.small,
    lineHeight: 19,
  },
  accountLink: {
    height: 40,
    alignItems: "center",
    justifyContent: "center",
  },
  accountLinkText: {
    fontFamily: "Inter_600SemiBold",
    fontSize: fontSizes.body,
    fontWeight: "600",
    color: colors.ink,
  },
  employerLinkText: {
    fontFamily: "Inter_500Medium",
    fontSize: fontSizes.body,
    color: colors.muted,
  },
  legal: {
    fontFamily: "Inter_400Regular",
    fontSize: fontSizes.label,
    lineHeight: 18,
    color: colors.muted,
    textAlign: "center",
  },
});
