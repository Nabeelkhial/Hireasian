import {
  ASIA_REGIONS,
  WORLD_REGIONS,
  searchCountries,
  type CountryRegion,
} from "@/lib/onboarding/countries";
import { colors } from "@hireasian/tokens";
import { useMemo, useState } from "react";
import {
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { fontSizes, radii } from "@/lib/theme/type";

const QUICK = [
  "Singapore",
  "Hong Kong",
  "Japan",
  "India",
  "Indonesia",
  "United Arab Emirates",
  "United Kingdom",
  "United States",
] as const;

type Props = {
  value: string;
  onChange: (country: string) => void;
};

export function CountryPicker({ value, onChange }: Props) {
  const [query, setQuery] = useState("");
  const [showAll, setShowAll] = useState(false);

  const regions: CountryRegion[] = useMemo(() => {
    if (query.trim()) return searchCountries(query, { includeWorld: true });
    if (showAll) return [...ASIA_REGIONS, ...WORLD_REGIONS];
    return [{ name: "Common", list: [...QUICK] }];
  }, [query, showAll]);

  return (
    <View style={styles.wrap}>
      <TextInput
        accessibilityLabel="Search countries"
        value={query}
        onChangeText={setQuery}
        placeholder="Search any country"
        placeholderTextColor={colors.muted}
        style={styles.search}
        autoCorrect={false}
        autoCapitalize="none"
      />
      {value ? (
        <View style={styles.selectedRow}>
          <Text style={styles.selectedLabel}>Selected</Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Clear ${value}`}
            onPress={() => onChange("")}
            style={styles.selectedChip}
          >
            <Text style={styles.selectedChipText}>{value} ×</Text>
          </Pressable>
        </View>
      ) : null}
      {regions.length === 0 ? (
        <Text style={styles.empty}>No country matches “{query}”.</Text>
      ) : (
        regions.map((rg) => (
          <View key={rg.name} style={styles.region}>
            <Text style={styles.regionName}>{rg.name}</Text>
            <View style={styles.chipWrap}>
              {rg.list.map((c) => {
                const active = value === c;
                return (
                  <Pressable
                    key={c}
                    accessibilityRole="button"
                    accessibilityState={{ selected: active }}
                    onPress={() => onChange(c)}
                    style={[styles.chip, active && styles.chipActive]}
                  >
                    <Text style={[styles.chipText, active && styles.chipTextActive]}>
                      {c}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
        ))
      )}
      {!query.trim() ? (
        <Pressable
          accessibilityRole="button"
          onPress={() => setShowAll((s) => !s)}
          style={styles.toggleAll}
        >
          <Text style={styles.toggleAllText}>
            {showAll ? "Show Asia + popular only" : "Show all countries"}
          </Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 12 },
  search: {
    height: 52,
    paddingHorizontal: 16,
    borderRadius: radii.input,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.surface,
    fontSize: fontSizes.lead,
    color: colors.ink,
  },
  selectedRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  selectedLabel: { fontSize: fontSizes.label, fontWeight: "600", color: colors.muted },
  selectedChip: {
    height: 36,
    paddingHorizontal: 14,
    borderRadius: radii.tag,
    backgroundColor: colors.jade,
    justifyContent: "center",
  },
  selectedChipText: { color: colors.surface, fontWeight: "600", fontSize: fontSizes.small },
  empty: { fontSize: fontSizes.body, color: colors.muted },
  region: { gap: 8 },
  regionName: {
    fontSize: fontSizes.label,
    fontWeight: "600",
    letterSpacing: 0.8,
    textTransform: "uppercase",
    color: colors.muted,
  },
  chipWrap: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: {
    height: 40,
    paddingHorizontal: 14,
    borderRadius: radii.tag,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.surface,
    justifyContent: "center",
  },
  chipActive: { borderColor: colors.ink, backgroundColor: colors.ink },
  chipText: { fontSize: fontSizes.small, fontWeight: "500", color: colors.ink },
  chipTextActive: { color: colors.surface },
  toggleAll: { height: 44, justifyContent: "center" },
  toggleAllText: {
    fontSize: fontSizes.body,
    fontWeight: "600",
    color: colors.jade,
  },
});
