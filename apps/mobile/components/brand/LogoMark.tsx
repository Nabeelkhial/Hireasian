import { useThemeColors } from "@/lib/theme/colors";
import { StyleSheet, View } from "react-native";

/** App mark: H stems + jade head, matching design geometry at small size. */
export function LogoMark({ size = 30 }: { size?: number }) {
  const s = size / 64;
  const colors = useThemeColors();
  return (
    <View
      accessibilityLabel="HireAsian"
      style={[
        styles.box,
        {
          width: size,
          height: size,
          borderRadius: 15 * s,
          backgroundColor: colors.ink,
        },
      ]}
    >
      <View
        style={{
          position: "absolute",
          left: 17 * s,
          top: 30 * s,
          width: 9 * s,
          height: 20 * s,
          borderRadius: 4.5 * s,
          backgroundColor: colors.paper,
        }}
      />
      <View
        style={{
          position: "absolute",
          left: 38 * s,
          top: 14 * s,
          width: 9 * s,
          height: 36 * s,
          borderRadius: 4.5 * s,
          backgroundColor: colors.paper,
        }}
      />
      <View
        style={{
          position: "absolute",
          left: 21 * s,
          top: 33 * s,
          width: 22 * s,
          height: 8 * s,
          borderRadius: 4 * s,
          backgroundColor: colors.paper,
        }}
      />
      <View
        style={{
          position: "absolute",
          left: 16.5 * s,
          top: 16 * s,
          width: 10 * s,
          height: 10 * s,
          borderRadius: 5 * s,
          backgroundColor: colors["jade-bright"],
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    overflow: "hidden",
  },
});
