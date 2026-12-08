import { BrandLoader } from "@/components/brand/BrandLoader";
import { JobListRow } from "@/components/list/JobListRow";
import { EnterUp } from "@/components/job/EnterUp";
import { DragList } from "@/components/motion/DragList";
import { DataState } from "@/components/ui/DataState";
import { SegmentedControl, type SegmentOption } from "@/components/ui/SegmentedControl";
import { apiDelete, apiGet, apiPost } from "@/lib/api";
import { joinMeta, postedAge } from "@/lib/jobs/format";
import { hapticLight, hapticSuccess } from "@/lib/haptics";
import { SPRING_SNAP } from "@/lib/motion/easing";
import { applyOrder, reorderWithin } from "@/lib/motion/order";
import { useReducedMotion } from "@/lib/motion/useReducedMotion";
import { useSessionGate } from "@/lib/session/hydration";
import { useThemeColors, type ThemeColors } from "@/lib/theme/colors";
import { space } from "@hireasian/tokens";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useRouter } from "expo-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Platform, Pressable, StyleSheet, Text, View } from "react-native";
// GH ScrollView so a long-press drag on a row can take over from scrolling.
import { ScrollView } from "react-native-gesture-handler";
import Animated, {
  FadeIn,
  FadeInDown,
  FadeOut,
  FadeOutDown,
  LinearTransition,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { fontSizes, radii } from "@/lib/theme/type";

/** Reanimated entering/layout often leaves opacity 0 on react-native-web. */
const RowWrap = Platform.OS === "web" ? View : Animated.View;
const WEB_NO_ROW_ANIM = Platform.OS === "web";

type SavedJob = {
  id: string;
  title: string;
  company_name: string;
  location: string | null;
  fit_score: number | null;
  decision: "interested" | "priority";
  // Shown when /saved returns them (list endpoint already does).
  department?: string | null;
  published_at?: string | null;
};

type SavedResponse = { data: SavedJob[]; meta: { count: number } };

type Filter = "all" | "interested" | "priority";

type Removed = {
  job: SavedJob;
  index: number;
  /** In-flight DELETE — Undo waits for it so re-save can't race the removal. */
  pending: Promise<unknown>;
};

const UNDO_MS = 6000;
const ORDER_KEY = "hireasian.saved-order.v1";
type Sort = "mine" | "fit";

export default function SavedScreen() {
  const theme = useThemeColors();
  const styles = useMemo(() => makeStyles(theme), [theme]);
  const reduceMotion = useReducedMotion();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const gate = useSessionGate();
  const [items, setItems] = useState<SavedJob[]>([]);
  const [status, setStatus] = useState<"loading" | "ready" | "error" | "signed_out">("loading");
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<Filter>("all");
  const [sort, setSort] = useState<Sort>("mine");
  // ponytail: custom order lives on this device only; sync it server-side if users ask.
  const [order, setOrder] = useState<string[]>([]);
  /** Layout-animate rows on a sort switch, not on a drop (the drop already put the row there). */
  const [animateSort, setAnimateSort] = useState(false);

  useEffect(() => {
    void AsyncStorage.getItem(ORDER_KEY)
      .then((raw) => {
        const ids: unknown = raw ? JSON.parse(raw) : [];
        if (Array.isArray(ids)) setOrder(ids.filter((x): x is string => typeof x === "string"));
      })
      .catch(() => undefined);
  }, []);

  const ordered = useMemo(
    () =>
      sort === "fit"
        ? [...items].sort((a, b) => (b.fit_score ?? -1) - (a.fit_score ?? -1))
        : applyOrder(items, order),
    [items, order, sort],
  );

  const reorderSection = useCallback(
    (next: SavedJob[]) => {
      const all = applyOrder(items, order).map((j) => j.id);
      const merged = reorderWithin(all, next.map((j) => j.id));
      setAnimateSort(false);
      setOrder(merged);
      void AsyncStorage.setItem(ORDER_KEY, JSON.stringify(merged)).catch(() => undefined);
    },
    [items, order],
  );
  const [toast, setToast] = useState<{ message: string; removed: Removed | null } | null>(
    null,
  );
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearToastTimer = useCallback(() => {
    if (toastTimer.current) {
      clearTimeout(toastTimer.current);
      toastTimer.current = null;
    }
  }, []);

  const showToast = useCallback(
    (message: string, removed: Removed | null) => {
      clearToastTimer();
      setToast({ message, removed });
      toastTimer.current = setTimeout(() => {
        setToast(null);
        toastTimer.current = null;
      }, UNDO_MS);
    },
    [clearToastTimer],
  );

  useEffect(() => clearToastTimer, [clearToastTimer]);

  const gatePhase = gate.phase;
  const load = useCallback(async () => {
    if (gatePhase === "hydrating") {
      setStatus("loading");
      return;
    }
    if (gatePhase !== "ready") {
      setStatus("signed_out");
      setItems([]);
      return;
    }
    setStatus("loading");
    setError(null);
    try {
      const body = await apiGet<SavedResponse>("/api/v1/saved");
      setItems(body.data);
      setStatus("ready");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Network error");
      setStatus("error");
    }
  }, [gatePhase]);

  useEffect(() => {
    void load();
  }, [load]);

  const priority = useMemo(
    () => ordered.filter((j) => j.decision === "priority"),
    [ordered],
  );
  const interested = useMemo(
    () => ordered.filter((j) => j.decision === "interested"),
    [ordered],
  );

  const filterOptions = useMemo<readonly SegmentOption<Filter>[]>(
    () => [
      { key: "all", label: `All ${items.length}`, accessibilityLabel: `All, ${items.length} saved` },
      {
        key: "interested",
        label: `Interested ${interested.length}`,
        accessibilityLabel: `Interested, ${interested.length} saved`,
      },
      {
        key: "priority",
        label: `Priority ${priority.length}`,
        accessibilityLabel: `Priority, ${priority.length} saved`,
      },
    ],
    [items.length, interested.length, priority.length],
  );

  const sections = useMemo(() => {
    const out: { key: string; title: string; jobs: SavedJob[] }[] = [];
    if ((filter === "all" || filter === "priority") && priority.length) {
      out.push({ key: "priority", title: "Priority", jobs: priority });
    }
    if ((filter === "all" || filter === "interested") && interested.length) {
      out.push({ key: "interested", title: "Interested", jobs: interested });
    }
    return out;
  }, [filter, priority, interested]);

  const fitLine = (j: SavedJob) =>
    joinMeta(
      j.company_name,
      j.fit_score != null ? `${j.fit_score} fit` : null,
      j.department,
      j.location,
      postedAge(j.published_at),
    );

  const animateRows = Platform.OS !== "web" && !reduceMotion;
  const layout = animateRows
    ? LinearTransition.springify()
        .damping(SPRING_SNAP.damping)
        .stiffness(SPRING_SNAP.stiffness)
        .mass(SPRING_SNAP.mass)
    : undefined;
  const rowIn = animateRows ? FadeIn.duration(180) : undefined;
  const rowOut = animateRows ? FadeOut.duration(140) : undefined;
  const toastIn = reduceMotion || Platform.OS === "web" ? undefined : FadeInDown.duration(200);
  const toastOut = reduceMotion || Platform.OS === "web" ? undefined : FadeOutDown.duration(140);

  const removeJob = useCallback(
    (job: SavedJob) => {
      const index = items.findIndex((j) => j.id === job.id);
      if (index < 0) return;
      hapticLight();
      setItems((cur) => cur.filter((j) => j.id !== job.id));
      const pending = apiDelete(`/api/v1/swipes/${job.id}`).catch(() => {
        // Server removal failed — put the job back so the list never lies.
        setItems((cur) =>
          cur.some((j) => j.id === job.id)
            ? cur
            : [...cur.slice(0, index), job, ...cur.slice(index)],
        );
        showToast("Couldn’t remove — it’s still saved.", null);
      });
      showToast(`Removed ${job.title}`, { job, index, pending });
    },
    [items, showToast],
  );

  const undoRemove = useCallback(async () => {
    const removed = toast?.removed;
    if (!removed) return;
    clearToastTimer();
    setToast(null);
    hapticSuccess();
    const { job, index } = removed;
    // Restore locally right away (optimistic), then re-save on the server.
    setItems((cur) =>
      cur.some((j) => j.id === job.id)
        ? cur
        : [...cur.slice(0, Math.min(index, cur.length)), job, ...cur.slice(Math.min(index, cur.length))],
    );
    try {
      await removed.pending;
      await apiPost("/api/v1/swipes", { job_id: job.id, decision: job.decision });
    } catch {
      setItems((cur) => cur.filter((j) => j.id !== job.id));
      showToast("Couldn’t restore — try saving it again from Discover.", null);
    }
  }, [clearToastTimer, showToast, toast]);

  const filterEmpty = status === "ready" && items.length > 0 && sections.length === 0;

  return (
    <View testID="saved-screen" style={[styles.screen, { paddingTop: insets.top + 8 }]}>
      <View style={styles.header}>
        <Text style={styles.title} accessibilityRole="header">
          Saved
        </Text>
      </View>

      {status === "loading" ? (
        <BrandLoader variant="screen" label="Loading saved jobs…" />
      ) : null}

      {status === "error" ? (
        <DataState
          kind="error"
          title="Couldn’t load saved jobs"
          body={error || "Something went wrong."}
          actionLabel="Try again"
          onAction={() => void load()}
        />
      ) : null}

      {status === "signed_out" ? (
        <DataState
          kind="empty"
          title="Sign in to see saved jobs"
          body="Your interested and priority saves sync after you sign in."
          actionLabel="Go to Discover"
          onAction={() => router.push("/(tabs)/discover")}
        />
      ) : null}

      {status === "ready" && items.length === 0 ? (
        <DataState
          kind="empty"
          title="Nothing saved yet"
          body="Swipe up on a job to save it as a priority, tap the bookmark on any job, or swipe right to mark it interested."
          actionLabel="Go to Discover"
          onAction={() => router.push("/(tabs)/discover")}
        />
      ) : null}

      {status === "ready" && items.length > 0 ? (
        <ScrollView
          contentContainerStyle={[
            styles.scroll,
            { paddingBottom: insets.bottom + (toast ? 96 : 24) },
          ]}
          showsVerticalScrollIndicator={false}
        >
          <EnterUp>
            <SegmentedControl
              options={filterOptions}
              value={filter}
              onChange={setFilter}
              accessibilityLabel="Filter saved jobs"
            />
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Sorted by ${sort === "mine" ? "your order" : "best fit"}. Change sort`}
              onPress={() => {
                hapticLight();
                setAnimateSort(true);
                setSort((s) => (s === "mine" ? "fit" : "mine"));
              }}
              hitSlop={8}
              style={styles.sortBtn}
            >
              <Text style={styles.sortText}>
                Sort: {sort === "mine" ? "Your order" : "Best fit"} ⇅
              </Text>
            </Pressable>
            {sort === "mine" && items.length > 1 ? (
              <Text style={styles.sortHint}>Long-press a job and drag to reorder.</Text>
            ) : null}
          </EnterUp>

          {filterEmpty ? (
            <DataState
              kind="empty"
              title={filter === "priority" ? "No priority jobs" : "No interested jobs"}
              body={
                filter === "priority"
                  ? "Swipe up on a job in Discover to mark it as a priority."
                  : "Jobs you swipe right on show up here."
              }
              actionLabel="Show all saved"
              onAction={() => setFilter("all")}
              secondaryLabel="Go to Discover"
              onSecondary={() => router.push("/(tabs)/discover")}
            />
          ) : null}

          {sections.map((section) => (
            <RowWrap
              key={section.key}
              {...(WEB_NO_ROW_ANIM
                ? {}
                : { layout, entering: rowIn, exiting: rowOut })}
              style={styles.section}
            >
              <Text style={styles.sectionLabel}>{section.title}</Text>
              <View style={styles.card}>
                <DragList
                  items={section.jobs}
                  keyOf={(job) => job.id}
                  labelOf={(job) => job.title}
                  enabled={sort === "mine"}
                  onReorder={reorderSection}
                  rowAnim={
                    WEB_NO_ROW_ANIM
                      ? undefined
                      : { layout: animateSort ? layout : undefined, entering: rowIn, exiting: rowOut }
                  }
                  renderItem={(job, idx) => (
                    <JobListRow
                      title={job.title}
                      companyName={job.company_name}
                      subtitle={fitLine(job)}
                      isLast={idx === section.jobs.length - 1}
                      onPress={() =>
                        router.push({ pathname: "/job/[id]", params: { id: job.id } })
                      }
                      trailing={
                        <Pressable
                          accessibilityRole="button"
                          accessibilityLabel={`Remove ${job.title} from saved`}
                          onPress={() => removeJob(job)}
                          hitSlop={4}
                          style={styles.removeBtn}
                        >
                          <Text style={styles.removeText}>Remove</Text>
                        </Pressable>
                      }
                    />
                  )}
                />
              </View>
            </RowWrap>
          ))}
        </ScrollView>
      ) : null}

      {toast ? (
        <Animated.View
          entering={toastIn}
          exiting={toastOut}
          style={[styles.toast, { bottom: insets.bottom + 16 }]}
          accessibilityRole="alert"
          accessibilityLiveRegion="polite"
        >
          <Text style={styles.toastText} numberOfLines={2}>
            {toast.message}
          </Text>
          {toast.removed ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Undo remove"
              onPress={() => void undoRemove()}
              style={styles.undoBtn}
            >
              <Text style={styles.undoText}>Undo</Text>
            </Pressable>
          ) : null}
        </Animated.View>
      ) : null}
    </View>
  );
}

function makeStyles(theme: ThemeColors) {
  const screenX = parseInt(space.screenX, 10);
  return StyleSheet.create({
    screen: { flex: 1, backgroundColor: theme.paper },
    header: {
      height: 56,
      paddingHorizontal: screenX,
      justifyContent: "center",
    },
    title: {
      fontFamily: "SpaceGrotesk_700Bold",
      fontSize: fontSizes.title,
      fontWeight: "700",
      letterSpacing: -0.72,
      color: theme.ink,
    },
    scroll: {
      paddingHorizontal: screenX,
      paddingTop: 16,
      gap: 24,
    },
    section: { gap: 12, flexShrink: 0 },
    sectionLabel: {
      fontSize: fontSizes.label,
      fontWeight: "600",
      letterSpacing: 0.96,
      textTransform: "uppercase",
      color: theme.muted,
    },
    card: {
      borderRadius: radii.card,
      backgroundColor: theme.surface,
      overflow: "hidden",
      flexShrink: 0,
    },
    removeBtn: {
      minWidth: 44,
      minHeight: 44,
      paddingHorizontal: 12,
      alignItems: "center",
      justifyContent: "center",
    },
    removeText: { fontSize: fontSizes.label, fontWeight: "600", color: theme.muted },
    sortBtn: { alignSelf: "flex-start", marginTop: 12, minHeight: 32, justifyContent: "center" },
    sortText: { fontSize: fontSizes.small, fontWeight: "600", color: theme.jade },
    sortHint: { fontSize: fontSizes.label, color: theme.muted, marginTop: 2 },
    toast: {
      position: "absolute",
      left: screenX,
      right: screenX,
      minHeight: 56,
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      paddingLeft: 16,
      paddingRight: 8,
      borderRadius: radii.button,
      backgroundColor: theme.surfaceElevated,
      borderWidth: 1,
      borderColor: theme.line,
      shadowColor: "#000000",
      shadowOpacity: 0.2,
      shadowRadius: 12,
      shadowOffset: { width: 0, height: 6 },
      elevation: 6,
    },
    toastText: { flex: 1, fontSize: fontSizes.body, color: theme.ink },
    undoBtn: {
      minWidth: 44,
      minHeight: 44,
      paddingHorizontal: 12,
      alignItems: "center",
      justifyContent: "center",
    },
    undoText: { fontSize: fontSizes.body, fontWeight: "700", color: theme.jade },
  });
}
