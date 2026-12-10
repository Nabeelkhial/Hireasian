/**
 * HireAsian OpenUI component library.
 *
 * One contract, two consumers: the app renders OpenUI Lang with it, and the API builds the
 * Gateway system prompt from its spec (`pnpm --filter @hireasian/mobile openui:spec`).
 * Every component wraps the existing design system (tokens, Card, ScoreRing, motion), so a
 * server-driven or AI-generated screen looks and moves exactly like a hand-built one.
 *
 * Rules for authors (server screens and the model):
 * - Root is always Screen. One Hero (dark card) max per screen. One accent (jade).
 * - Numbers are numbers (CountUp animates them); formatting lives in the component.
 * - Navigation and mutations go through actions, never through text.
 */
import { CountUp } from "@/components/motion/CountUp";
import { PressScale } from "@/components/motion/PressScale";
import { EnterUp } from "@/components/job/EnterUp";
import {
  Card as DsCard,
  DARK,
  Funnel as DsFunnel,
  JADE_BRIGHT,
  Meter as DsMeter,
  SectionHead,
  WeekBars as DsWeekBars,
} from "@/components/dashboard/Dashboard";
import { Button as DsButton } from "@/components/ui/Button";
import { DataState } from "@/components/ui/DataState";
import { Icon, type IconName } from "@/components/ui/Icon";
import { ScoreRing as DsScoreRing } from "@/components/ui/ScoreRing";
import { useThemeColors } from "@/lib/theme/colors";
import { createLibrary, defineComponent, useTriggerAction, type ComponentRenderer } from "@openuidev/react-lang";
import * as Haptics from "expo-haptics";
import { useEffect, useState, type ReactNode } from "react";
import { Pressable, ScrollView, StyleSheet, Switch, Text as RNText, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  ANSWER_COMPONENTS,
  askAssistant,
  buildComponents,
  componentGroups,
  navigate,
  percent,
  saveJob,
  SCREEN_COMPONENTS,
} from "./schema";

/** Fires a component's action prop, with a light haptic first. */
function useFire() {
  const trigger = useTriggerAction();
  return (label: string, act: unknown) => {
    if (!act) return;
    void Haptics.selectionAsync().catch(() => undefined);
    void trigger(label, undefined, act as Parameters<typeof trigger>[2]);
  };
}

const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => Array.from(w)[0]?.toUpperCase() ?? "")
    .join("");

// ─── Native renderers, keyed by component name (schemas live in ./schema) ──

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const renderers: Record<string, ComponentRenderer<any>> = {
  Text: ({ props }) => {
    const t = useThemeColors();
    const v = props.variant ?? "body";
    const style =
      v === "title"
        ? { fontFamily: "SpaceGrotesk_600SemiBold", fontSize: 16, lineHeight: 21, fontWeight: "600" as const, color: t.ink }
        : v === "muted"
          ? { fontSize: 13, lineHeight: 18, color: t.muted }
          : v === "eyebrow"
            ? { fontSize: 12, fontWeight: "700" as const, letterSpacing: 0.6, textTransform: "uppercase" as const, color: t.jade }
            : { fontSize: 15, lineHeight: 22, color: t.ink };
    return <RNText style={style}>{props.text}</RNText>;
  },
  Button: ({ props }) => {
    const fire = useFire();
    return (
      <DsButton
        label={props.label}
        variant={props.variant ?? "primary"}
        size="md"
        icon={props.icon}
        onPress={() => fire(props.label, props.action)}
      />
    );
  },
  Buttons: ({ props, renderNode }) => (
    <View style={props.direction === "row" ? styles.row : styles.col}>{renderNode(props.buttons)}</View>
  ),
  Stat: ({ props }) => {
    const t = useThemeColors();
    return (
      <View style={styles.stat} accessible accessibilityLabel={`${props.label}: ${props.value}`}>
        <CountUp value={props.value} style={[styles.statNum, { color: t.ink }, props.highlight && props.value > 0 && { color: t.jade }]} />
        <RNText style={[styles.statLabel, { color: t.muted }]}>{props.label}</RNText>
      </View>
    );
  },
  StatRow: ({ props, renderNode }) => {
    const t = useThemeColors();
    return <View style={[styles.statRow, { backgroundColor: t.surface }]}>{renderNode(props.stats)}</View>;
  },
  WeekBars: ({ props }) => <DsWeekBars values={props.values ?? []} labels={props.labels ?? []} onDark />,
  HeroStats: ({ props }) => (
    <View style={styles.heroStats}>
      {((props.labels ?? []) as any[]).map((label, i) => (
        <View key={label} style={[styles.heroStat, i > 0 && styles.heroStatDivider]}>
          <CountUp value={props.values?.[i] ?? 0} style={styles.heroStatNum} />
          <RNText style={styles.heroStatLabel}>{label}</RNText>
        </View>
      ))}
    </View>
  ),
  Hero: ({ props, renderNode }) => (
    <View style={styles.hero}>
      <View style={styles.heroTop}>
        <View>
          <RNText style={styles.heroEyebrow}>{props.eyebrow}</RNText>
          <View style={styles.heroNumRow}>
            <CountUp value={props.value} style={styles.heroNum} />
            <RNText style={styles.heroUnit}>{props.unit}</RNText>
          </View>
        </View>
        {props.pill ? (
          <View style={styles.heroPill}>
            <Icon name="zap" size={14} color={JADE_BRIGHT} />
            <RNText style={styles.heroPillText}>{props.pill}</RNText>
          </View>
        ) : null}
      </View>
      {props.children ? <View style={styles.heroBody}>{renderNode(props.children)}</View> : null}
    </View>
  ),
  ScoreRing: ({ props }) => (
    <DsScoreRing score={Math.round(props.score)} size={props.size ?? 92} strokeWidth={(props.size ?? 92) < 64 ? 4 : 8} caption={props.caption ?? ""} />
  ),
  Meter: ({ props }) => <DsMeter label={props.label} value={props.value} />,
  Funnel: ({ props }) => (
    <DsFunnel
      stages={((props.labels ?? []) as any[]).map((label, i) => ({ label, value: props.values?.[i] ?? 0, hint: props.hints?.[i] || undefined }))}
    />
  ),
  ScoreBreakdown: ({ props }) => (
    <View style={styles.breakdown}>
      <DsScoreRing score={Math.round(props.score)} size={92} strokeWidth={8} caption={props.caption} />
      <View style={styles.meters}>
        {((props.labels ?? []) as any[]).map((label, i) => (
          <DsMeter key={label} label={label} value={props.values?.[i] ?? 0} />
        ))}
      </View>
    </View>
  ),
  Chips: ({ props }) => {
    const t = useThemeColors();
    const tone = props.tone ?? "neutral";
    return (
      <View style={styles.chips}>
        {((props.items ?? []) as any[]).map((item) => (
          <View
            key={item}
            style={[styles.chip, { backgroundColor: tone === "match" ? t["tint-green"] : t.divider }]}
          >
            {tone === "match" ? <Icon name="check" size={12} color={t.jade} strokeWidth={2.4} /> : null}
            <RNText style={[styles.chipText, { color: tone === "match" ? t["on-tint-green"] : t.muted }]}>{item}</RNText>
          </View>
        ))}
      </View>
    );
  },
  NextStep: ({ props }) => {
    const t = useThemeColors();
    const fire = useFire();
    return (
      <PressScale accessibilityRole="button" accessibilityLabel={props.title} onPress={() => fire(props.title, props.action)}>
        <DsCard style={styles.nextCard}>
          <View style={[styles.iconTile, { backgroundColor: t["tint-green"] }]}>
            <Icon name={props.icon ?? "sparkles"} color={t.jade} size={22} />
          </View>
          <View style={styles.flex}>
            <RNText style={[styles.eyebrow, { color: t.jade }]}>{props.eyebrow ?? "Next best step"}</RNText>
            <RNText style={[styles.cardTitle, { color: t.ink }]} numberOfLines={2}>
              {props.title}
            </RNText>
            <RNText style={[styles.cardBody, { color: t.muted }]} numberOfLines={2}>
              {props.body}
            </RNText>
          </View>
          <Icon name="chevronRight" color={t.muted} />
        </DsCard>
      </PressScale>
    );
  },
  JobCard: ({ props }) => {
    const t = useThemeColors();
    const fire = useFire();
    return (
      <PressScale
        accessibilityRole="button"
        accessibilityLabel={`${props.title} at ${props.company}${props.fit != null ? `, ${props.fit} fit` : ""}`}
        onPress={() => fire(props.title, props.action)}
      >
        <DsCard style={styles.jobCard}>
          <View style={styles.jobTop}>
            <View style={[styles.logo, { backgroundColor: t.ink }]}>
              <RNText style={[styles.logoText, { color: t.surface }]}>{initials(props.company)}</RNText>
            </View>
            {props.fit != null ? <DsScoreRing score={Math.round(props.fit)} size={48} strokeWidth={4} caption="" /> : null}
          </View>
          <RNText style={[styles.jobTitle, { color: t.ink }]} numberOfLines={2}>
            {props.title}
          </RNText>
          <RNText style={[styles.cardBody, { color: t.muted }]} numberOfLines={1}>
            {props.meta}
          </RNText>
          <View style={styles.reasons}>
            {((props.reasons ?? []) as any[]).slice(0, 2).map((r) => (
              <View key={r} style={styles.reason}>
                <Icon name="check" size={12} color={t.jade} strokeWidth={2.4} />
                <RNText style={[styles.reasonText, { color: t.ink }]} numberOfLines={1}>
                  {r}
                </RNText>
              </View>
            ))}
          </View>
        </DsCard>
      </PressScale>
    );
  },
  Carousel: ({ props, renderNode }) => (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      snapToInterval={248}
      decelerationRate="fast"
      style={styles.bleed}
      contentContainerStyle={styles.carousel}
    >
      {renderNode(props.cards)}
    </ScrollView>
  ),
  Row: ({ props }) => {
    const t = useThemeColors();
    const fire = useFire();
    const statusColor =
      props.status === "done" ? t.jade : props.status === "waiting" ? t["on-tint-amber"] : props.status === "closed" ? t.muted : t.ink;
    const body = (
      <View style={styles.rowInner}>
        {props.logo ? (
          <View style={[styles.logoSm, { backgroundColor: t.ink }]}>
            <RNText style={[styles.logoText, { color: t.surface }]}>{initials(props.logo)}</RNText>
          </View>
        ) : props.icon ? (
          <View style={[styles.iconTileSm, { backgroundColor: t["tint-green"] }]}>
            <Icon name={props.icon} size={16} color={t.jade} />
          </View>
        ) : null}
        <View style={styles.flex}>
          <RNText style={[styles.rowTitle, { color: t.ink }]} numberOfLines={2}>
            {props.title}
          </RNText>
          {props.subtitle ? (
            <RNText style={[styles.cardBody, { color: t.muted }]} numberOfLines={2}>
              {props.subtitle}
            </RNText>
          ) : null}
        </View>
        {props.value ? (
          <View style={styles.rowValue}>
            {props.status ? <View style={[styles.dot, { backgroundColor: statusColor }]} /> : null}
            <RNText style={[styles.rowValueText, { color: props.status ? statusColor : t.muted }]}>{props.value}</RNText>
          </View>
        ) : null}
        {props.action ? <Icon name="chevronRight" color={t.muted} size={18} /> : null}
      </View>
    );
    if (!props.action) return body;
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={[props.title, props.subtitle, props.value].filter(Boolean).join(", ")}
        onPress={() => fire(props.title, props.action)}
        style={({ pressed }) => pressed && { backgroundColor: t.divider }}
      >
        {body}
      </Pressable>
    );
  },
  ToggleRow: ({ props }) => {
    const t = useThemeColors();
    const trigger = useTriggerAction();
    const [on, setOn] = useState(Boolean(props.value));
    useEffect(() => setOn(Boolean(props.value)), [props.value]);
    return (
      <View style={styles.rowInner}>
        <View style={styles.flex}>
          <RNText style={[styles.rowTitle, { color: t.ink }]}>{props.title}</RNText>
          {props.subtitle ? <RNText style={[styles.cardBody, { color: t.muted }]}>{props.subtitle}</RNText> : null}
        </View>
        <Switch
          accessibilityLabel={props.title}
          value={on}
          trackColor={{ true: t.jade, false: t.line }}
          onValueChange={(v) => {
            setOn(v);
            void Haptics.selectionAsync().catch(() => undefined);
            // The host saves it; on failure it calls revert(), so the switch never lies.
            void trigger(props.title, undefined, {
              type: "SetSetting",
              params: { key: props.name, value: v, revert: () => setOn(!v) },
            });
          }}
        />
      </View>
    );
  },
  List: ({ props, renderNode }) => {
    const t = useThemeColors();
    const rows = (props.rows ?? []) as unknown[];
    return (
      <View>
        {props.title ? <RNText style={[styles.listTitle, { color: t.muted }]}>{props.title}</RNText> : null}
        <View style={[styles.list, { backgroundColor: t.surface }]}>
          {rows.map((r, i) => (
            <View key={i} style={i > 0 && [styles.listDivider, { borderTopColor: t.line }]}>
              {renderNode(r)}
            </View>
          ))}
        </View>
      </View>
    );
  },
  RankRow: ({ props }) => {
    const t = useThemeColors();
    const fire = useFire();
    const medal = props.rank <= 3;
    return (
      <PressScale accessibilityRole="button" accessibilityLabel={`Rank ${props.rank}, ${props.name}, ${props.fit} fit`} onPress={() => fire(props.name, props.action)}>
        <DsCard style={styles.rankCard}>
          <View style={styles.rankTop}>
            <View style={[styles.rankBadge, { backgroundColor: medal ? t.ink : t.divider }]}>
              <CountUp value={props.rank} style={[styles.rankNum, { color: medal ? t.surface : t.ink }]} />
            </View>
            <View style={styles.flex}>
              <RNText style={[styles.rowTitle, { color: t.ink }]}>{props.name}</RNText>
              <RNText style={[styles.cardBody, { color: t.muted }]} numberOfLines={1}>
                {props.headline}
              </RNText>
            </View>
            <DsScoreRing score={Math.round(props.fit)} size={48} strokeWidth={4} caption="" />
          </View>
          <View style={styles.chips}>
            {((props.reasons ?? []) as any[]).slice(0, 3).map((r) => (
              <View key={r} style={[styles.chip, { backgroundColor: t["tint-green"] }]}>
                <Icon name="check" size={12} color={t.jade} strokeWidth={2.4} />
                <RNText style={[styles.chipText, { color: t["on-tint-green"] }]}>{r}</RNText>
              </View>
            ))}
            {props.risk ? (
              <View style={[styles.chip, { backgroundColor: t.divider }]}>
                <RNText style={[styles.chipText, { color: t.muted }]}>{props.risk}</RNText>
              </View>
            ) : null}
          </View>
        </DsCard>
      </PressScale>
    );
  },
  Checklist: ({ props }) => {
    const t = useThemeColors();
    const fire = useFire();
    const labels: string[] = props.labels ?? [];
    const doneCount = labels.filter((_, i) => props.done?.[i]).length;
    return (
      <DsCard style={styles.gap12}>
        <View style={styles.rowBetween}>
          <RNText style={[styles.cardTitle, { color: t.ink }]}>{props.title}</RNText>
          <RNText style={[styles.cardBody, { color: t.muted }]}>
            {doneCount}/{labels.length}
          </RNText>
        </View>
        <DsMeter label="" value={labels.length ? (doneCount / labels.length) * 100 : 0} />
        {labels.map((label, i) => {
          const done = Boolean(props.done?.[i]);
          return (
            <View key={label} style={styles.stepRow}>
              <View style={[styles.stepDot, { backgroundColor: done ? t.jade : t.divider }]}>
                {done ? <Icon name="check" size={12} color="#FFFFFF" strokeWidth={2.6} /> : <RNText style={[styles.stepNum, { color: t.muted }]}>{i + 1}</RNText>}
              </View>
              <RNText style={[styles.cardBody, { color: done ? t.muted : t.ink }, done && styles.strike]}>{label}</RNText>
            </View>
          );
        })}
        {props.action && doneCount < labels.length ? (
          <DsButton label="Continue" variant="primary" size="sm" onPress={() => fire("Continue setup", props.action)} />
        ) : null}
      </DsCard>
    );
  },
  Empty: ({ props }) => {
    const fire = useFire();
    return (
      <DataState
        kind={props.kind}
        title={props.title}
        body={props.body}
        actionLabel={props.action ? props.actionLabel : undefined}
        onAction={props.action ? () => fire(props.actionLabel ?? props.title, props.action) : undefined}
      />
    );
  },
  Section: ({ props, renderNode }) => {
    const t = useThemeColors();
    const fire = useFire();
    return (
      <View>
        <SectionHead
          title={props.title}
          right={
            props.linkLabel && props.linkAction ? (
              <Pressable accessibilityRole="button" hitSlop={8} onPress={() => fire(props.linkLabel!, props.linkAction)}>
                <RNText style={[styles.link, { color: t.jade }]}>{props.linkLabel}</RNText>
              </Pressable>
            ) : undefined
          }
        />
        <View style={styles.sectionBody}>{renderNode(props.children)}</View>
      </View>
    );
  },
  Card: ({ props, renderNode }) => <DsCard style={styles.gap12}>{renderNode(props.children)}</DsCard>,
  Greeting: ({ props }) => {
    const t = useThemeColors();
    const fire = useFire();
    const h = new Date().getHours();
    const hello = h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening";
    const date = new Date().toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long" });
    return (
      <View style={styles.greeting}>
        <View style={[styles.avatar, { backgroundColor: t["tint-green"] }]}>
          <RNText style={[styles.avatarText, { color: t["on-tint-green"] }]}>{initials(props.name || "?")}</RNText>
        </View>
        <View style={styles.flex}>
          <RNText style={[styles.date, { color: t.muted }]}>{date}</RNText>
          <RNText style={[styles.hello, { color: t.ink }]} numberOfLines={1} accessibilityRole="header">
            {hello}, {props.name}
          </RNText>
        </View>
        <PressScale
          accessibilityRole="button"
          accessibilityLabel={props.unread ? `Notifications, ${props.unread} unread` : "Notifications"}
          onPress={() => fire("Notifications", { type: "Navigate", params: { href: "/ui/screen/notifications" } })}
          style={[styles.bell, { backgroundColor: t.surface }]}
        >
          <Icon name="bell" color={t.ink} />
          {props.unread ? <View style={[styles.badge, { backgroundColor: t.jade }]} /> : null}
        </PressScale>
      </View>
    );
  },
  Screen: ({ props, renderNode }) => {
    const t = useThemeColors();
    const insets = useSafeAreaInsets();
    const kids = (props.children ?? []) as unknown[];
    return (
      <ScrollView
        style={{ flex: 1, backgroundColor: t.paper }}
        contentContainerStyle={[styles.screen, { paddingTop: insets.top + 12, paddingBottom: insets.bottom + 120 }]}
        showsVerticalScrollIndicator={false}
      >
        {props.title ? (
          <View>
            <RNText accessibilityRole="header" style={[styles.title, { color: t.ink }]}>
              {props.title}
            </RNText>
            {props.subtitle ? <RNText style={[styles.subtitle, { color: t.muted }]}>{props.subtitle}</RNText> : null}
          </View>
        ) : null}
        {kids.map((k, i) => (
          <EnterUp key={i} delayMs={Math.min(i, 6) * 40}>
            {renderNode(k) as ReactNode}
          </EnterUp>
        ))}
      </ScrollView>
    );
  },
  FollowUps: ({ props }) => {
    const t = useThemeColors();
    const trigger = useTriggerAction();
    return (
      <View style={styles.col}>
        {((props.questions ?? []) as any[]).slice(0, 3).map((q) => (
          <Pressable
            key={q}
            accessibilityRole="button"
            onPress={() => void trigger(q)}
            style={[styles.followUp, { borderColor: t.line, backgroundColor: t.surface }]}
          >
            <RNText style={[styles.followUpText, { color: t.ink }]}>{q}</RNText>
            <Icon name="arrowUpRight" size={16} color={t.muted} />
          </Pressable>
        ))}
      </View>
    );
  },
  Answer: ({ props, renderNode }) => <View style={styles.answer}>{renderNode(props.children)}</View>,
};

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const C = buildComponents(defineComponent as any, renderers) as Record<string, any>;

export const library = createLibrary({
  id: "hireasian-mobile",
  root: "Screen",
  components: SCREEN_COMPONENTS.map((n) => C[n]),
  actions: [navigate, saveJob, askAssistant],
  functions: [percent],
  componentGroups,
});

/**
 * Library for AI answers (assistant, "Why this fit?", resume and interview feedback). Same
 * components as screens minus full-page ones; actions can open a job or save it, never apply or pay.
 */
export const answerLibrary = createLibrary({
  id: "hireasian-answers",
  root: "Answer",
  components: ANSWER_COMPONENTS.map((n) => C[n]),
  actions: [navigate, saveJob],
  functions: [percent],
});

const styles = StyleSheet.create({
  flex: { flex: 1 },
  answer: { gap: 14 },
  followUp: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 10, borderWidth: 1, borderRadius: 16, paddingHorizontal: 16, paddingVertical: 12 },
  followUpText: { fontSize: 15, flex: 1 },
  row: { flexDirection: "row", gap: 10 },
  col: { gap: 10 },
  rowBetween: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  gap12: { gap: 12 },
  screen: { paddingHorizontal: 20, gap: 22 },
  title: { fontFamily: "SpaceGrotesk_700Bold", fontSize: 28, lineHeight: 34, fontWeight: "700" },
  subtitle: { fontSize: 15, lineHeight: 21, marginTop: 4 },
  sectionBody: { gap: 12 },
  link: { fontSize: 14, fontWeight: "600" },
  greeting: { flexDirection: "row", alignItems: "center", gap: 12 },
  avatar: { width: 44, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center" },
  avatarText: { fontFamily: "SpaceGrotesk_600SemiBold", fontSize: 15, fontWeight: "600" },
  date: { fontSize: 12, fontWeight: "600" },
  hello: { fontFamily: "SpaceGrotesk_600SemiBold", fontSize: 22, fontWeight: "600" },
  bell: { width: 44, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center" },
  badge: { position: "absolute", top: 10, right: 11, width: 8, height: 8, borderRadius: 4 },
  hero: { backgroundColor: DARK, borderRadius: 28, padding: 20, gap: 18 },
  heroTop: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start" },
  heroEyebrow: { fontSize: 13, fontWeight: "600", color: "rgba(255,255,255,0.6)" },
  heroNumRow: { flexDirection: "row", alignItems: "baseline", gap: 8, marginTop: 2 },
  heroNum: { fontFamily: "SpaceGrotesk_700Bold", fontSize: 44, lineHeight: 50, fontWeight: "700", color: "#FFFFFF", fontVariant: ["tabular-nums"] },
  heroUnit: { fontSize: 15, fontWeight: "500", color: "rgba(255,255,255,0.7)" },
  heroPill: { flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 10, height: 28, borderRadius: 14, backgroundColor: "rgba(63,191,147,0.14)" },
  heroPillText: { fontSize: 12, fontWeight: "700", color: JADE_BRIGHT, fontVariant: ["tabular-nums"] },
  heroBody: { gap: 18 },
  heroStats: { flexDirection: "row", borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: "rgba(255,255,255,0.14)", paddingTop: 14 },
  heroStat: { flex: 1, alignItems: "center", gap: 2 },
  heroStatDivider: { borderLeftWidth: StyleSheet.hairlineWidth, borderLeftColor: "rgba(255,255,255,0.14)" },
  heroStatNum: { fontFamily: "SpaceGrotesk_700Bold", fontSize: 22, fontWeight: "700", color: "#FFFFFF", fontVariant: ["tabular-nums"] },
  heroStatLabel: { fontSize: 12, color: "rgba(255,255,255,0.6)" },
  statRow: { flexDirection: "row", paddingVertical: 16, borderRadius: 20 },
  stat: { flex: 1, alignItems: "center" },
  statNum: { fontFamily: "SpaceGrotesk_700Bold", fontSize: 28, lineHeight: 32, fontWeight: "700", fontVariant: ["tabular-nums"] },
  statLabel: { fontSize: 12, marginTop: 2 },
  breakdown: { flexDirection: "row", alignItems: "center", gap: 18 },
  meters: { flex: 1, gap: 10 },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  chip: { flexDirection: "row", alignItems: "center", gap: 4, height: 28, paddingHorizontal: 10, borderRadius: 14 },
  chipText: { fontSize: 12, fontWeight: "600" },
  nextCard: { flexDirection: "row", alignItems: "center", gap: 14 },
  iconTile: { width: 44, height: 44, borderRadius: 14, alignItems: "center", justifyContent: "center" },
  iconTileSm: { width: 32, height: 32, borderRadius: 10, alignItems: "center", justifyContent: "center" },
  eyebrow: { fontSize: 12, fontWeight: "700", textTransform: "uppercase", letterSpacing: 0.6 },
  cardTitle: { fontFamily: "SpaceGrotesk_600SemiBold", fontSize: 16, lineHeight: 21, fontWeight: "600" },
  cardBody: { fontSize: 13, lineHeight: 18 },
  bleed: { marginHorizontal: -20 },
  carousel: { paddingHorizontal: 20, gap: 12, paddingBottom: 8 },
  jobCard: { width: 236, gap: 8 },
  jobTop: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 4 },
  logo: { width: 44, height: 44, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  logoSm: { width: 40, height: 40, borderRadius: 10, alignItems: "center", justifyContent: "center" },
  logoText: { fontSize: 14, fontWeight: "700" },
  jobTitle: { fontFamily: "SpaceGrotesk_600SemiBold", fontSize: 16, lineHeight: 21, fontWeight: "600", minHeight: 42 },
  reasons: { gap: 6, marginTop: 4 },
  reason: { flexDirection: "row", alignItems: "center", gap: 6 },
  reasonText: { fontSize: 12, flex: 1 },
  rowInner: { flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 16, paddingVertical: 14, minHeight: 56 },
  rowTitle: { fontSize: 15, fontWeight: "600", lineHeight: 20 },
  rowValue: { flexDirection: "row", alignItems: "center", gap: 6 },
  rowValueText: { fontSize: 13, fontWeight: "600" },
  dot: { width: 8, height: 8, borderRadius: 4 },
  listTitle: { fontSize: 13, fontWeight: "600", marginBottom: 8, marginLeft: 4 },
  list: { borderRadius: 20, overflow: "hidden" },
  listDivider: { borderTopWidth: StyleSheet.hairlineWidth, marginLeft: 16 },
  rankCard: { gap: 12 },
  rankTop: { flexDirection: "row", alignItems: "center", gap: 12 },
  rankBadge: { width: 36, height: 36, borderRadius: 18, alignItems: "center", justifyContent: "center" },
  rankNum: { fontFamily: "SpaceGrotesk_700Bold", fontSize: 16, fontWeight: "700", fontVariant: ["tabular-nums"] },
  stepRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  stepDot: { width: 24, height: 24, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  stepNum: { fontSize: 12, fontWeight: "700" },
  strike: { textDecorationLine: "line-through" },
});
