import { CountUp } from "@/components/motion/CountUp";
import { PressScale } from "@/components/motion/PressScale";
import { Button } from "@/components/ui/Button";
import { apiGet } from "@/lib/api";
import { hapticSelection } from "@/lib/haptics";
import { useThemeColors, type ThemeColors } from "@/lib/theme/colors";
import { useEffect, useMemo, useState } from "react";
import { Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { EMPTY_FILTERS, countActiveFilters, filtersToQuery, resumePresets, type DiscoverFilterState, type ResumePreset } from "./filterQuery";

export { EMPTY_FILTERS, countActiveFilters, filtersToQuery, type DiscoverFilterState } from "./filterQuery";

type Opt = [value: string, label: string];
const WORKPLACE: Opt[] = [["", "Any"], ["remote", "Remote"], ["hybrid", "Hybrid"], ["onsite", "On-site"]];
const EMPLOYMENT: Opt[] = [["", "Any"], ["full_time", "Full-time"], ["part_time", "Part-time"], ["contract", "Contract"], ["internship", "Internship"]];
const SENIORITY: Opt[] = [["", "Any"], ["intern", "Intern"], ["junior", "Junior"], ["mid", "Mid"], ["senior", "Senior"], ["lead", "Lead"], ["executive", "Executive"]];
const POSTED: Opt[] = [["", "Any time"], ["1", "24h"], ["3", "3 days"], ["7", "7 days"], ["30", "30 days"]];
const SORTS: Opt[] = [["recent", "Newest"], ["fit", "Best fit"], ["relevance", "Relevance"], ["salary_desc", "Highest pay"]];

// The jobs API reports page size, not a true total, so the live count asks for a full page and says "100+" at the cap.
const COUNT_CAP = 100;

/** T3. ponytail: in-screen Modal sheet, not an expo-router formSheet route; move it when filters need a deep link. */
export function DiscoverFilters({ value, onApply }: { value: DiscoverFilterState; onApply: (next: DiscoverFilterState) => void }) {
  const theme = useThemeColors();
  const s = useMemo(() => makeStyles(theme), [theme]);
  const insets = useSafeAreaInsets();
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState(value);
  const [count, setCount] = useState<number | null>(null);
  const [presets, setPresets] = useState<ResumePreset[]>(resumePresets(null));
  const active = countActiveFilters(value);
  const set = (k: keyof DiscoverFilterState) => (v: string) => setDraft((d) => ({ ...d, [k]: v }));

  // Resume presets load once, the first time the sheet opens; "Remote" works even if this fails.
  useEffect(() => {
    if (!open || presets.length > 1) return;
    apiGet<Parameters<typeof resumePresets>[0]>("/api/v1/auth/me")
      .then((me) => setPresets(resumePresets(me)))
      .catch(() => undefined);
  }, [open, presets.length]);

  // Live "Show N roles": debounced 300ms after the last change.
  useEffect(() => {
    if (!open) return;
    let live = true;
    const t = setTimeout(() => {
      apiGet<{ data: unknown[] }>(`/api/v1/jobs?${filtersToQuery(draft, { limit: COUNT_CAP })}`)
        .then((b) => live && setCount(b.data.length))
        .catch(() => live && setCount(null));
    }, 300);
    return () => {
      live = false;
      clearTimeout(t);
    };
  }, [draft, open]);

  const Chips = ({ k, opts }: { k: keyof DiscoverFilterState; opts: Opt[] }) => (
    <View style={s.row}>
      {opts.map(([v, label]) => {
        const on = draft[k] === v;
        return (
          <PressScale
            key={v || "any"}
            accessibilityRole="button"
            accessibilityState={{ selected: on }}
            onPress={() => {
              hapticSelection();
              set(k)(v);
            }}
            style={[s.chip, on && s.chipOn]}
          >
            <Text style={[s.chipText, on && s.chipTextOn]}>{label}</Text>
          </PressScale>
        );
      })}
    </View>
  );

  const Field = ({ k, label, placeholder, upper, numeric }: { k: keyof DiscoverFilterState; label: string; placeholder: string; upper?: boolean; numeric?: boolean }) => (
    <TextInput
      accessibilityLabel={label}
      value={draft[k]}
      onChangeText={numeric ? (t) => set(k)(t.replace(/[^0-9.]/g, "")) : set(k)}
      placeholder={placeholder}
      placeholderTextColor={theme.muted}
      autoCapitalize={upper ? "characters" : "none"}
      keyboardType={numeric ? "numeric" : "default"}
      returnKeyType="done"
      style={s.input}
    />
  );

  return (
    <>
      <PressScale
        accessibilityRole="button"
        accessibilityLabel={active ? `Filters, ${active} active` : "Filters"}
        onPress={() => {
          setDraft(value);
          setCount(null);
          setOpen(true);
        }}
        style={s.trigger}
      >
        <Text style={s.triggerText}>Filters</Text>
        {active ? (
          <View style={s.badge}>
            <Text style={s.badgeText}>{active}</Text>
          </View>
        ) : null}
      </PressScale>

      <Modal visible={open} animationType="slide" transparent onRequestClose={() => setOpen(false)}>
        <Pressable accessibilityRole="button" style={s.backdrop} onPress={() => setOpen(false)} accessibilityLabel="Close filters" />
        <View style={[s.sheet, { paddingBottom: insets.bottom + 12 }]} accessibilityViewIsModal>
          <View style={s.grabber} />
          <Text style={s.sheetTitle} accessibilityRole="header">
            Filters
          </Text>
          <ScrollView contentContainerStyle={s.body} keyboardShouldPersistTaps="handled">
            <Text style={s.label}>From your resume</Text>
            <View style={s.row}>
              {presets.map((p) => {
                const on = Object.entries(p.patch).every(([k, v]) => draft[k as keyof DiscoverFilterState] === v);
                return (
                  <PressScale
                    key={p.label}
                    accessibilityRole="button"
                    accessibilityState={{ selected: on }}
                    onPress={() => {
                      hapticSelection();
                      setDraft((d) => ({ ...d, ...Object.fromEntries(Object.keys(p.patch).map((k) => [k, on ? EMPTY_FILTERS[k as keyof DiscoverFilterState] : p.patch[k as keyof DiscoverFilterState]])) }));
                    }}
                    style={[s.chip, on && s.chipOn]}
                  >
                    <Text style={[s.chipText, on && s.chipTextOn]}>{p.label}</Text>
                  </PressScale>
                );
              })}
            </View>
            <Text style={s.label}>Role keywords</Text>
            {Field({ k: "q", label: "Role keywords", placeholder: "Product manager, data" })}
            <Text style={s.label}>Location</Text>
            <View style={s.pair}>
              <View style={s.pairSmall}>{Field({ k: "country_code", label: "Country code", placeholder: "SG", upper: true })}</View>
              <View style={s.pairBig}>{Field({ k: "city", label: "City", placeholder: "City" })}</View>
            </View>
            <Text style={s.label}>Workplace</Text>
            {Chips({ k: "workplace_type", opts: WORKPLACE })}
            <Text style={s.label}>Seniority</Text>
            {Chips({ k: "seniority", opts: SENIORITY })}
            <Text style={s.label}>Minimum salary</Text>
            <Text style={s.hint}>Roles that don't show pay stay visible unless you set a minimum.</Text>
            <View style={s.pair}>
              <View style={s.pairBig}>{Field({ k: "salary_min", label: "Minimum salary", placeholder: "Optional", numeric: true })}</View>
              <View style={s.pairSmall}>{Field({ k: "salary_currency", label: "Salary currency", placeholder: "USD", upper: true })}</View>
            </View>
            <Text style={s.label}>Posted within</Text>
            {Chips({ k: "posted_within", opts: POSTED })}
            <Text style={s.label}>Industry</Text>
            {Field({ k: "industry", label: "Industry", placeholder: "Fintech" })}
            <Text style={s.label}>Job type</Text>
            {Chips({ k: "employment_type", opts: EMPLOYMENT })}
            <Text style={s.label}>Skills</Text>
            {Field({ k: "skills", label: "Skills, comma separated", placeholder: "python, sql" })}
            <Text style={s.label}>Company</Text>
            {Field({ k: "company", label: "Company", placeholder: "Optional" })}
            <Text style={s.label}>Sort</Text>
            {Chips({ k: "sort", opts: SORTS })}
          </ScrollView>

          <View style={s.footer}>
            <View style={s.footerReset}>
              <Button label="Reset" variant="ghost" size="md" onPress={() => setDraft(EMPTY_FILTERS)} />
            </View>
            <View style={s.footerApply}>
              <PressScale
                accessibilityRole="button"
                accessibilityLabel={count === null ? "Show roles" : `Show ${count >= COUNT_CAP ? "100 plus" : count} roles`}
                onPress={() => {
                  onApply(draft);
                  setOpen(false);
                }}
                style={s.apply}
              >
                <Text style={s.applyText}>{count === null ? "Show" : "Show "}</Text>
                {count === null ? null : (
                  <CountUp value={Math.min(count, COUNT_CAP)} duration={420} style={[s.applyText, s.num]} />
                )}
                <Text style={s.applyText}>
                  {count !== null && count >= COUNT_CAP ? "+" : ""} {count === 1 ? "role" : "roles"}
                </Text>
              </PressScale>
            </View>
          </View>
        </View>
      </Modal>
    </>
  );
}

function makeStyles(t: ThemeColors) {
  return StyleSheet.create({
    trigger: {
      minHeight: 44,
      paddingHorizontal: 14,
      borderRadius: 22,
      backgroundColor: t.surface,
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      shadowColor: "#14171A",
      shadowOpacity: 0.06,
      shadowRadius: 18,
      shadowOffset: { width: 0, height: 6 },
      elevation: 2,
    },
    triggerText: { fontSize: 15, fontFamily: "Inter_600SemiBold", fontWeight: "600", color: t.ink },
    badge: { minWidth: 20, height: 20, borderRadius: 10, paddingHorizontal: 5, backgroundColor: t.jade, alignItems: "center", justifyContent: "center" },
    badgeText: { fontSize: 12, fontWeight: "700", color: t.surface, fontVariant: ["tabular-nums"] },
    backdrop: { flex: 1, backgroundColor: "rgba(20,23,26,0.4)" },
    sheet: { maxHeight: "88%", backgroundColor: t.paper, borderTopLeftRadius: 28, borderTopRightRadius: 28 },
    grabber: { alignSelf: "center", width: 36, height: 5, borderRadius: 3, backgroundColor: t.line, marginTop: 8 },
    sheetTitle: { fontFamily: "SpaceGrotesk_700Bold", fontSize: 22, fontWeight: "700", color: t.ink, paddingHorizontal: 20, paddingTop: 12, paddingBottom: 4 },
    body: { paddingHorizontal: 20, paddingBottom: 16, gap: 8 },
    label: { marginTop: 14, fontSize: 13, fontFamily: "Inter_600SemiBold", fontWeight: "600", color: t.ink },
    hint: { fontSize: 13, lineHeight: 18, color: t.muted },
    input: { minHeight: 52, borderRadius: 14, borderWidth: 1, borderColor: t.line, backgroundColor: t.surface, paddingHorizontal: 14, fontSize: 16, color: t.ink },
    pair: { flexDirection: "row", gap: 8 },
    pairSmall: { width: 96 },
    pairBig: { flex: 1 },
    row: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
    chip: { minHeight: 44, paddingHorizontal: 14, borderRadius: 999, backgroundColor: t.divider, justifyContent: "center" },
    chipOn: { backgroundColor: t.ink },
    chipText: { fontSize: 14, fontFamily: "Inter_500Medium", color: t.ink },
    chipTextOn: { color: t.paper },
    footer: { flexDirection: "row", gap: 12, paddingHorizontal: 20, paddingTop: 12, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: t.line },
    footerReset: { width: 104 },
    footerApply: { flex: 1 },
    apply: { minHeight: 48, borderRadius: 24, backgroundColor: t.jade, flexDirection: "row", alignItems: "center", justifyContent: "center" },
    applyText: { fontSize: 16, fontFamily: "Inter_600SemiBold", fontWeight: "600", color: t.surface },
    num: { fontVariant: ["tabular-nums"] },
  });
}
