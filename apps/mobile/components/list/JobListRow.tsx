import { companyInitials } from "@/lib/jobs/initials";
import { colors } from "@hireasian/tokens";
import type { ReactNode } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

type JobListRowProps = {
  title: string;
  companyName: string;
  subtitle?: string;
  trailing?: ReactNode;
  onPress: () => void;
  isLast?: boolean;
};

export function JobListRow({
  title,
  companyName,
  subtitle,
  trailing,
  onPress,
  isLast,
}: JobListRowProps) {
  const initials = companyInitials(companyName);

  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [
        styles.row,
        !isLast && styles.rowBorder,
        pressed && styles.rowPressed,
      ]}
    >
      <View style={styles.logo}>
        <Text style={styles.logoText}>{initials || "?"}</Text>
      </View>
      <View style={styles.body}>
        <Text style={styles.title} numberOfLines={2}>
          {title}
        </Text>
        {subtitle ? (
          <Text style={styles.subtitle} numberOfLines={2}>
            {subtitle}
          </Text>
        ) : null}
      </View>
      {trailing}
      <Text style={styles.chevron} accessibilityElementsHidden>
        ›
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    minHeight: 64,
    paddingHorizontal: 16,
    paddingVertical: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    flexShrink: 0,
  },
  rowBorder: {
    borderBottomWidth: 1,
    borderBottomColor: colors.divider,
  },
  rowPressed: { opacity: 0.92 },
  logo: {
    width: 40,
    height: 40,
    borderRadius: 10,
    backgroundColor: colors.ink,
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },
  logoText: { color: colors.surface, fontWeight: "700", fontSize: 13 },
  body: { flex: 1, minWidth: 0, gap: 2 },
  title: { fontSize: 15, fontWeight: "600", color: colors.ink },
  subtitle: { fontSize: 13, color: colors.muted, lineHeight: 18 },
  chevron: { fontSize: 20, color: colors.muted, fontWeight: "300" },
});