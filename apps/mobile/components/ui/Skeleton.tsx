import { Card } from "@/components/dashboard/Dashboard";
import { Shimmer } from "@/components/motion/Shimmer";
import { useThemeColors } from "@/lib/theme/colors";
import { StyleSheet, View, type DimensionValue } from "react-native";

// C6: structural bones that mirror the real layout, so content lands where the bones were.
// ponytail: one bone primitive (Shimmer) + a preset per screen; add presets as screens move off BrandLoader.

const Bone = ({ w = "100%", h = 12, r = 6 }: { w?: DimensionValue; h?: number; r?: number }) => (
  <Shimmer style={{ width: w, height: h, borderRadius: r }} />
);

function Wrap({ label, children, inset = true }: { label: string; children: React.ReactNode; inset?: boolean }) {
  return (
    <View style={[styles.wrap, !inset && { paddingHorizontal: 0 }]} accessibilityRole="progressbar" accessibilityLabel={label}>
      {children}
    </View>
  );
}

/** Dark hero placeholder: keeps the one-hero rhythm while loading. */
function HeroBone({ height = 220 }: { height?: number }) {
  const theme = useThemeColors();
  return <View style={[styles.hero, { height, backgroundColor: theme.divider }]} />;
}

export function RowBone() {
  return (
    <View style={styles.row}>
      <Bone w={44} h={44} r={12} />
      <View style={styles.rowText}>
        <Bone w="70%" h={14} />
        <Bone w="45%" h={12} />
      </View>
    </View>
  );
}

/** Lives inside Today's padded scroll body, under the real header. */
export function TodaySkeleton() {
  return (
    <Wrap label="Loading Today" inset={false}>
      <HeroBone />
      <Card style={styles.card}>
        <Bone w="40%" h={12} />
        <Bone w="80%" h={18} />
        <Bone w="60%" h={14} />
      </Card>
      <Card style={styles.card}>
        <RowBone />
        <RowBone />
      </Card>
    </Wrap>
  );
}

/** Stats strip + grouped rows (Applied, Saved, Notifications). */
export function ListSkeleton({ label, rows = 5 }: { label: string; rows?: number }) {
  return (
    <Wrap label={label}>
      <View style={styles.stats}>
        {[0, 1, 2].map((i) => (
          <Card key={i} style={[styles.card, styles.stat]}>
            <Bone w="50%" h={24} />
            <Bone w="70%" h={12} />
          </Card>
        ))}
      </View>
      <Card style={styles.card}>
        {Array.from({ length: rows }, (_, i) => (
          <RowBone key={i} />
        ))}
      </Card>
    </Wrap>
  );
}

export function JobDetailSkeleton() {
  return (
    <Wrap label="Loading job">
      <View style={styles.header}>
        <Bone w={48} h={48} r={12} />
        <View style={styles.rowText}>
          <Bone w="40%" h={14} />
          <Bone w="30%" h={12} />
        </View>
      </View>
      <Bone w="85%" h={28} r={8} />
      <View style={styles.chips}>
        {[88, 110, 76, 96].map((w) => (
          <Bone key={w} w={w} h={32} r={16} />
        ))}
      </View>
      <HeroBone height={260} />
    </Wrap>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, paddingHorizontal: 20, paddingTop: 12, gap: 22 },
  header: { flexDirection: "row", alignItems: "center", gap: 12 },
  hero: { borderRadius: 28 },
  card: { gap: 12 },
  row: { flexDirection: "row", alignItems: "center", gap: 12, minHeight: 64 },
  rowText: { flex: 1, gap: 8 },
  stats: { flexDirection: "row", gap: 10 },
  stat: { flex: 1 },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
});
