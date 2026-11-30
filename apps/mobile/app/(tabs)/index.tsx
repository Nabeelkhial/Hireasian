import { colors, fontSize, space } from "@hireasian/tokens";
import { StyleSheet, Text, View } from "react-native";

export default function WelcomeScreen() {
  return (
    <View style={styles.container} accessibilityRole="summary">
      <Text style={styles.brand} accessibilityRole="header">
        HireAsian
      </Text>
      <Text style={styles.tagline}>
        Swipe into roles that fit — AI helps you apply with proof.
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.paper,
    paddingHorizontal: parseInt(space.screenX, 10),
    justifyContent: "center",
  },
  brand: {
    fontFamily: "SpaceGrotesk_700Bold",
    fontSize: 34,
    lineHeight: 36,
    letterSpacing: -0.03 * 34,
    fontWeight: "700",
    color: colors.ink,
  },
  tagline: {
    marginTop: 12,
    fontFamily: "Inter_400Regular",
    fontSize: parseInt(fontSize.body, 10),
    lineHeight: 22,
    color: colors.muted,
  },
});
