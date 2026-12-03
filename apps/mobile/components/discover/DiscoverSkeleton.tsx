import { BrandLoader } from "@/components/brand/BrandLoader";
import { Shimmer } from "@/components/motion/Shimmer";
import { colors, space } from "@hireasian/tokens";
import { StyleSheet, Text, View } from "react-native";

export function DiscoverSkeleton() {
  return (
    <View
      style={styles.wrap}
      accessibilityRole="progressbar"
      accessibilityLabel="Finding your matches"
    >
      <BrandLoader variant="inline" label="Finding matches that fit" />
      <Text style={styles.label}>Building your deck</Text>
      <View style={styles.card}>
        <Shimmer style={styles.logo} />
        <Shimmer style={styles.lineLg} />
        <Shimmer style={styles.lineMd} />
        <Shimmer style={styles.lineSm} />
        <View style={styles.bars}>
          <Shimmer style={styles.bar} />
          <Shimmer style={styles.bar} />
          <Shimmer style={styles.bar} />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    flex: 1,
    paddingHorizontal: parseInt(space.screenX, 10),
    paddingTop: 8,
    gap: 12,
  },
  label: {
    fontFamily: "SpaceGrotesk_600SemiBold",
    fontSize: 18,
    color: colors.ink,
  },
  card: {
    flex: 1,
    maxHeight: 520,
    borderRadius: 24,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
    padding: 20,
    gap: 14,
  },
  logo: { width: 48, height: 48, borderRadius: 12 },
  lineLg: { height: 22, width: "78%", borderRadius: 8 },
  lineMd: { height: 16, width: "62%", borderRadius: 8 },
  lineSm: { height: 14, width: "44%", borderRadius: 8 },
  bars: { marginTop: 12, gap: 10 },
  bar: { height: 10, width: "100%", borderRadius: 6 },
});
