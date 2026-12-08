import { companyInitials } from "@/lib/jobs/initials";
import { useThemeColors, type ThemeColors } from "@/lib/theme/colors";
import { useMemo, type ReactNode } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { fontSizes, radii } from "@/lib/theme/type";

type JobListRowProps = {
  title: string;
  companyName: string;
  subtitle?: string;
  /** Spoken after the row (e.g. what to do next); not shown. */
  hint?: string;
  trailing?: ReactNode;
  onPress: () => void;
  isLast?: boolean;
};

export function JobListRow({
  title,
  companyName,
  subtitle,
  hint,
  trailing,
  onPress,
  isLast,
}: JobListRowProps) {
  const theme = useThemeColors();
  const styles = useMemo(() => makeStyles(theme), [theme]);
  const initials = companyInitials(companyName);

  return (
    <View style={[styles.row, !isLast && styles.rowBorder]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={subtitle ? `${title}, ${subtitle}` : title}
        accessibilityHint={hint}
        onPress={onPress}
        style={({ pressed }) => [styles.main, pressed && styles.rowPressed]}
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
        {!trailing ? (
          <Text style={styles.chevron} accessibilityElementsHidden>
            ›
          </Text>
        ) : null}
      </Pressable>
      {trailing}
    </View>
  );
}

function makeStyles(theme: ThemeColors) {
  return StyleSheet.create({
    row: {
      minHeight: 64,
      flexDirection: "row",
      alignItems: "center",
      flexShrink: 0,
    },
    rowBorder: {
      borderBottomWidth: 1,
      borderBottomColor: theme.divider,
    },
    main: {
      flex: 1,
      minWidth: 0,
      minHeight: 64,
      paddingLeft: 16,
      paddingRight: 16,
      paddingVertical: 12,
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
    },
    rowPressed: { opacity: 0.92 },
    logo: {
      width: 40,
      height: 40,
      borderRadius: radii.sm,
      backgroundColor: theme.ink,
      alignItems: "center",
      justifyContent: "center",
      flexShrink: 0,
    },
    logoText: { color: theme.paper, fontWeight: "700", fontSize: fontSizes.small },
    body: { flex: 1, minWidth: 0, gap: 2 },
    title: { fontSize: fontSizes.body, fontWeight: "600", color: theme.ink },
    subtitle: { fontSize: fontSizes.small, color: theme.muted, lineHeight: 18 },
    chevron: { fontSize: fontSizes.heading, color: theme.muted, fontWeight: "300" },
  });
}
