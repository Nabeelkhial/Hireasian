import { colors, space } from "@hireasian/tokens";
import { useMemo, useState } from "react";
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { fontSizes, radii } from "@/lib/theme/type";

export type DiscoverFilterState = {
  country_code: string;
  workplace_type: string;
  employment_type: string;
  seniority: string;
  salary_min: string;
  salary_currency: string;
  skills: string;
  company: string;
  sort: string;
};

export const EMPTY_FILTERS: DiscoverFilterState = {
  country_code: "",
  workplace_type: "",
  employment_type: "",
  seniority: "",
  salary_min: "",
  salary_currency: "",
  skills: "",
  company: "",
  sort: "recent",
};

const WORKPLACE = ["", "remote", "hybrid", "onsite"];
const EMPLOYMENT = ["", "full_time", "part_time", "contract", "internship"];
const SENIORITY = ["", "intern", "junior", "mid", "senior", "lead", "executive"];
const SORTS = ["recent", "relevance", "salary_desc", "fit"];

export function filtersToQuery(f: DiscoverFilterState): string {
  const params = new URLSearchParams();
  params.set("exclude_swiped", "true");
  params.set("limit", "40");
  params.set("sort", f.sort || "recent");
  if (f.country_code.trim()) params.set("country_code", f.country_code.trim().toUpperCase());
  if (f.workplace_type) params.set("workplace_type", f.workplace_type);
  if (f.employment_type) params.set("employment_type", f.employment_type);
  if (f.seniority) params.set("seniority", f.seniority);
  if (f.salary_min.trim()) params.set("salary_min", f.salary_min.trim());
  if (f.salary_currency.trim()) params.set("salary_currency", f.salary_currency.trim().toUpperCase());
  if (f.skills.trim()) params.set("skills", f.skills.trim());
  if (f.company.trim()) params.set("company", f.company.trim());
  return params.toString();
}

export function countActiveFilters(f: DiscoverFilterState): number {
  let n = 0;
  for (const [k, v] of Object.entries(f)) {
    if (k === "sort") continue;
    if (String(v).trim()) n += 1;
  }
  return n;
}

type Props = {
  value: DiscoverFilterState;
  onApply: (next: DiscoverFilterState) => void;
};

export function DiscoverFilters({ value, onApply }: Props) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState(value);
  const active = useMemo(() => countActiveFilters(value), [value]);

  const openSheet = () => {
    setDraft(value);
    setOpen(true);
  };

  const Chip = ({
    label,
    selected,
    onPress,
  }: {
    label: string;
    selected: boolean;
    onPress: () => void;
  }) => (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={[styles.chip, selected && styles.chipOn]}
    >
      <Text style={[styles.chipText, selected && styles.chipTextOn]}>{label || "Any"}</Text>
    </Pressable>
  );

  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Open job filters"
        onPress={openSheet}
        style={styles.trigger}
      >
        <Text style={styles.triggerText}>Filters{active ? ` · ${active}` : ""}</Text>
      </Pressable>

      <Modal visible={open} animationType="slide" transparent onRequestClose={() => setOpen(false)}>
        <View style={styles.backdrop}>
          <View style={styles.sheet}>
            <Text style={styles.sheetTitle}>Filters</Text>
            <ScrollView contentContainerStyle={styles.sheetBody}>
              <Text style={styles.label}>Country code</Text>
              <TextInput
                accessibilityLabel="Country code"
                value={draft.country_code}
                onChangeText={(t) => setDraft((d) => ({ ...d, country_code: t }))}
                placeholder="e.g. SG"
                autoCapitalize="characters"
                style={styles.input}
              />

              <Text style={styles.label}>Workplace</Text>
              <View style={styles.row}>
                {WORKPLACE.map((w) => (
                  <Chip
                    key={`w-${w || "any"}`}
                    label={w || "Any"}
                    selected={draft.workplace_type === w}
                    onPress={() => setDraft((d) => ({ ...d, workplace_type: w }))}
                  />
                ))}
              </View>

              <Text style={styles.label}>Employment</Text>
              <View style={styles.row}>
                {EMPLOYMENT.map((w) => (
                  <Chip
                    key={`e-${w || "any"}`}
                    label={w || "Any"}
                    selected={draft.employment_type === w}
                    onPress={() => setDraft((d) => ({ ...d, employment_type: w }))}
                  />
                ))}
              </View>

              <Text style={styles.label}>Seniority</Text>
              <View style={styles.row}>
                {SENIORITY.map((w) => (
                  <Chip
                    key={`s-${w || "any"}`}
                    label={w || "Any"}
                    selected={draft.seniority === w}
                    onPress={() => setDraft((d) => ({ ...d, seniority: w }))}
                  />
                ))}
              </View>

              <Text style={styles.label}>Min salary</Text>
              <Text style={styles.hint}>
                Roles that do not disclose pay stay visible unless you set a minimum. Missing salary
                is never counted as a match — it is a data limit, not a fit signal.
              </Text>
              <TextInput
                accessibilityLabel="Minimum salary"
                value={draft.salary_min}
                onChangeText={(t) => setDraft((d) => ({ ...d, salary_min: t.replace(/[^0-9.]/g, "") }))}
                keyboardType="numeric"
                placeholder="Optional"
                style={styles.input}
              />
              <Text style={styles.label}>Currency</Text>
              <TextInput
                accessibilityLabel="Salary currency"
                value={draft.salary_currency}
                onChangeText={(t) => setDraft((d) => ({ ...d, salary_currency: t }))}
                placeholder="USD"
                autoCapitalize="characters"
                style={styles.input}
              />

              <Text style={styles.label}>Skills (comma-separated)</Text>
              <TextInput
                accessibilityLabel="Skills"
                value={draft.skills}
                onChangeText={(t) => setDraft((d) => ({ ...d, skills: t }))}
                placeholder="python, sql"
                style={styles.input}
              />

              <Text style={styles.label}>Company</Text>
              <TextInput
                accessibilityLabel="Company"
                value={draft.company}
                onChangeText={(t) => setDraft((d) => ({ ...d, company: t }))}
                placeholder="Optional"
                style={styles.input}
              />

              <Text style={styles.label}>Sort</Text>
              <View style={styles.row}>
                {SORTS.map((w) => (
                  <Chip
                    key={`sort-${w}`}
                    label={w}
                    selected={draft.sort === w}
                    onPress={() => setDraft((d) => ({ ...d, sort: w }))}
                  />
                ))}
              </View>
            </ScrollView>

            <View style={styles.actions}>
              <Pressable
                accessibilityRole="button"
                onPress={() => {
                  setDraft(EMPTY_FILTERS);
                  onApply(EMPTY_FILTERS);
                  setOpen(false);
                }}
                style={styles.clearBtn}
              >
                <Text style={styles.clearText}>Clear</Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                onPress={() => {
                  onApply(draft);
                  setOpen(false);
                }}
                style={styles.applyBtn}
              >
                <Text style={styles.applyText}>Apply</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  trigger: {
    minHeight: 44,
    paddingHorizontal: 12,
    borderRadius: radii.button,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.surface,
    justifyContent: "center",
  },
  triggerText: { fontSize: fontSizes.body, fontWeight: "600", color: colors.ink },
  backdrop: { flex: 1, backgroundColor: "rgba(0,0,0,0.35)", justifyContent: "flex-end" },
  sheet: {
    maxHeight: "88%",
    backgroundColor: colors.paper,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingBottom: 24,
  },
  sheetTitle: {
    fontFamily: "SpaceGrotesk_600SemiBold",
    fontSize: fontSizes.heading,
    paddingHorizontal: parseInt(space.screenX, 10),
    paddingTop: 16,
    paddingBottom: 8,
    color: colors.ink,
  },
  sheetBody: { paddingHorizontal: parseInt(space.screenX, 10), gap: 8, paddingBottom: 16 },
  label: { marginTop: 8, fontSize: fontSizes.label, fontWeight: "600", color: colors.muted, textTransform: "uppercase" },
  hint: { fontSize: fontSizes.small, lineHeight: 19, color: colors.muted, marginBottom: 4 },
  input: {
    minHeight: 44,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radii.button,
    paddingHorizontal: 12,
    backgroundColor: colors.surface,
    color: colors.ink,
  },
  row: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: {
    minHeight: 36,
    paddingHorizontal: 10,
    borderRadius: radii.tag,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.surface,
    justifyContent: "center",
  },
  chipOn: { backgroundColor: colors.ink, borderColor: colors.ink },
  chipText: { fontSize: fontSizes.small, color: colors.ink },
  chipTextOn: { color: colors.surface },
  actions: {
    flexDirection: "row",
    gap: 12,
    paddingHorizontal: parseInt(space.screenX, 10),
    paddingTop: 8,
  },
  clearBtn: {
    flex: 1,
    minHeight: 48,
    borderRadius: radii.button,
    borderWidth: 1,
    borderColor: colors.line,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.surface,
  },
  clearText: { fontWeight: "600", color: colors.ink },
  applyBtn: {
    flex: 1,
    minHeight: 48,
    borderRadius: radii.button,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.jade,
  },
  applyText: { fontWeight: "600", color: colors.surface },
});
