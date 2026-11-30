import { LogoMark } from "@/components/brand/LogoMark";
import { Button } from "@/components/ui/Button";
import { LANGUAGES } from "@/lib/onboarding/countries";
import { useOnboardingStore } from "@/stores/onboarding";
import { colors, fontSize, radius, space } from "@hireasian/tokens";
import { useRouter } from "expo-router";
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

export default function WelcomeScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const language = useOnboardingStore((s) => s.language);
  const setLanguage = useOnboardingStore((s) => s.setLanguage);

  const goOnboarding = () => router.push("/onboarding/1");

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={[
        styles.content,
        { paddingTop: Math.max(insets.top, 12) + 12, paddingBottom: insets.bottom + 24 },
      ]}
    >
      <View style={styles.topRow}>
        <LogoMark />
        <Text style={styles.wordmark}>HireAsian</Text>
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
                style={[styles.langChip, active && styles.langChipActive]}
              >
                <Text style={[styles.langText, active && styles.langTextActive]}>
                  {lang}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      <View style={styles.stage} accessibilityLabel="Example job cards">
        <View style={styles.demoCard}>
          <Text style={styles.demoTitle}>Senior PM, Payments</Text>
          <Text style={styles.demoMeta}>Kopi Pay · Singapore · Hybrid</Text>
          <View style={styles.fitBox}>
            <Text style={styles.fitScore}>
              86<Text style={styles.fitMuted}> /100 fit</Text>
            </Text>
            <Text style={styles.fitPlus}>+ 7 of 9 skills match</Text>
            <Text style={styles.fitMinus}>− Lending experience</Text>
          </View>
        </View>
        <View style={styles.hintPill}>
          <Text style={styles.hintText}>Swipe right on jobs that fit</Text>
        </View>
      </View>

      <Text style={styles.headline}>
        Find work{"\n"}that fits you.
      </Text>
      <Text style={styles.sub}>
        Jobs across Asia, one at a time. Every match explained. Every application
        approved by you.
      </Text>

      <View style={styles.ctaBlock}>
        <Button label="Get started" variant="primary" onPress={goOnboarding} />
        <View style={styles.oauthRow}>
          <View style={styles.oauthHalf}>
            <Button label="Google" variant="secondary" onPress={goOnboarding} />
          </View>
          <View style={styles.oauthHalf}>
            <Button label="Apple" variant="secondary" onPress={goOnboarding} />
          </View>
        </View>
        <Pressable
          accessibilityRole="link"
          onPress={goOnboarding}
          style={styles.accountLink}
        >
          <Text style={styles.accountLinkText}>I already have an account</Text>
        </Pressable>
        <Text style={styles.legal}>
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
    fontSize: 20,
    letterSpacing: -0.6,
    color: colors.ink,
    fontWeight: "700",
  },
  langScroll: { flexGrow: 0, maxWidth: "100%" },
  langRow: { gap: 6, alignItems: "center" },
  langChip: {
    height: 36,
    paddingHorizontal: 10,
    borderRadius: 18,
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
    fontSize: 13,
    color: colors.ink,
  },
  langTextActive: {
    color: colors["jade-dark"],
    fontWeight: "600",
  },
  stage: {
    marginTop: 16,
    height: 280,
    borderRadius: parseInt(radius.panel, 10),
    backgroundColor: colors.jade,
    overflow: "hidden",
    alignItems: "center",
    justifyContent: "center",
    padding: 20,
  },
  demoCard: {
    width: 224,
    borderRadius: 20,
    backgroundColor: colors.surface,
    padding: 16,
    gap: 6,
    shadowColor: "#04281E",
    shadowOpacity: 0.35,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 18 },
    elevation: 8,
  },
  demoTitle: {
    fontFamily: "SpaceGrotesk_600SemiBold",
    fontSize: 17,
    fontWeight: "600",
    color: colors.ink,
  },
  demoMeta: {
    fontFamily: "Inter_400Regular",
    fontSize: 12,
    color: colors.muted,
  },
  fitBox: {
    marginTop: 8,
    padding: 10,
    borderRadius: 12,
    backgroundColor: colors.paper,
    gap: 3,
  },
  fitScore: {
    fontFamily: "SpaceGrotesk_700Bold",
    fontSize: 20,
    fontWeight: "700",
    color: colors.jade,
  },
  fitMuted: {
    fontFamily: "Inter_400Regular",
    fontSize: 12,
    color: colors.muted,
    fontWeight: "400",
  },
  fitPlus: {
    fontSize: 12,
    color: colors.jade,
    fontWeight: "700",
  },
  fitMinus: {
    fontSize: 12,
    color: colors["on-tint-red"],
    fontWeight: "600",
  },
  hintPill: {
    position: "absolute",
    bottom: 18,
    height: 30,
    paddingHorizontal: 14,
    borderRadius: 15,
    backgroundColor: "rgba(0,0,0,0.24)",
    justifyContent: "center",
  },
  hintText: {
    color: colors.surface,
    fontSize: 13,
    fontWeight: "600",
  },
  headline: {
    marginTop: 28,
    fontFamily: "SpaceGrotesk_600SemiBold",
    fontSize: parseInt(fontSize.display, 10),
    lineHeight: 36,
    letterSpacing: -1,
    fontWeight: "600",
    color: colors.ink,
  },
  sub: {
    marginTop: 10,
    fontFamily: "Inter_400Regular",
    fontSize: parseInt(fontSize.body, 10),
    lineHeight: 22,
    color: colors.muted,
  },
  ctaBlock: {
    marginTop: "auto",
    paddingTop: 16,
    gap: 10,
  },
  oauthRow: { flexDirection: "row", gap: 10 },
  oauthHalf: { flex: 1 },
  accountLink: {
    height: 40,
    alignItems: "center",
    justifyContent: "center",
  },
  accountLinkText: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 15,
    fontWeight: "600",
    color: colors.ink,
  },
  legal: {
    fontFamily: "Inter_400Regular",
    fontSize: 12,
    lineHeight: 18,
    color: colors.muted,
    textAlign: "center",
  },
});
