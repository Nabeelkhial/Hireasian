import { SwipeCard, type SwipeCardJob } from "@/components/discover/SwipeCard";
import { Magnetic } from "@/components/motion/Magnetic";
import {
  applyDecision,
  createDeckState,
  isEmpty,
  undoDecision,
  type Decision,
  type DeckState,
  NOT_OPEN_TOAST,
} from "@/lib/discover/deck";
import { SPRING_FLY, SPRING_SNAP, easeOutStrong } from "@/lib/motion/easing";
import { useReducedMotion } from "@/lib/motion/useReducedMotion";
import { useThemeColors } from "@/lib/theme/colors";
import { colors } from "@hireasian/tokens";
import * as Haptics from "expo-haptics";
import { useRouter } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Animated, {
  FadeIn,
  FadeInDown,
  FadeOutDown,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from "react-native-reanimated";
import { fontSizes, radii } from "@/lib/theme/type";

function hapticLight() {
  void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => undefined);
}

function hapticMedium() {
  void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => undefined);
}

function hapticSuccess() {
  void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
}

type Props = {
  jobs: SwipeCardJob[];
  /** May resolve to a toast that replaces the default once the server says what happened. */
  onDecision?: (jobId: string, decision: Decision) => void | Promise<string | void>;
  onUndo?: (jobId: string) => void;
  /** "See similar" on the not-open-to-your-country toast; gets the job just swiped. */
  onSeeSimilar?: (jobId: string) => void;
  emptyTitle?: string;
  emptyBody?: string;
  emptyPrimaryLabel?: string;
  emptySecondaryLabel?: string;
  onEmptySecondary?: () => void;
  resumeReady?: boolean;
  prefsComplete?: boolean;
};

export function SwipeDeck({
  jobs,
  onDecision,
  onUndo,
  onSeeSimilar,
  emptyTitle = "You're caught up",
  emptyBody = "New matches arrive each morning. Start over to review this deck again.",
  emptyPrimaryLabel = "Start over",
  emptySecondaryLabel,
  onEmptySecondary,
  resumeReady = false,
  prefsComplete = false,
}: Props) {
  const fitHints = { resumeReady, prefsComplete };
  const router = useRouter();
  const theme = useThemeColors();
  const reduceMotion = useReducedMotion();
  const [state, setState] = useState<DeckState>(() => createDeckState(jobs));
  const dx = useSharedValue(0);
  const dy = useSharedValue(0);
  const yesO = useSharedValue(0);
  const noO = useSharedValue(0);
  const prioO = useSharedValue(0);
  /** Promoted next-card entrance: 0.96 → 1 after each advance. */
  const frontScale = useSharedValue(1);
  const reduceMotionSV = useSharedValue(0);

  useEffect(() => {
    reduceMotionSV.value = reduceMotion ? 1 : 0;
  }, [reduceMotion, reduceMotionSV]);

  useEffect(() => {
    setState(createDeckState(jobs));
    dx.value = 0;
    dy.value = 0;
    yesO.value = 0;
    noO.value = 0;
    prioO.value = 0;
    frontScale.value = 1;
  }, [jobs, dx, dy, yesO, noO, prioO, frontScale]);

  const crossedThreshold = useRef(false);

  const commit = useCallback(
    (decision: Decision) => {
      hapticMedium();
      setState((prev) => {
        if (prev.index >= prev.jobs.length) return prev;
        const jobId = prev.jobs[prev.index].id;
        void Promise.resolve(onDecision?.(jobId, decision)).then((msg) => {
          if (msg) setState((s) => (s.history.at(-1)?.jobId === jobId ? { ...s, toast: msg } : s));
        });
        return applyDecision(prev, decision);
      });
      dx.value = 0;
      dy.value = 0;
      yesO.value = 0;
      noO.value = 0;
      prioO.value = 0;
      crossedThreshold.current = false;
      if (reduceMotion) {
        frontScale.value = 1;
      } else {
        frontScale.value = 0.96;
        frontScale.value = withSpring(1, SPRING_SNAP);
      }
    },
    [dx, dy, yesO, noO, prioO, frontScale, onDecision, reduceMotion],
  );

  const onThresholdCross = useCallback(() => {
    if (crossedThreshold.current) return;
    crossedThreshold.current = true;
    hapticLight();
  }, []);

  const resetThreshold = useCallback(() => {
    crossedThreshold.current = false;
  }, []);

  const flyThenCommit = useCallback(
    (decision: Decision, velocityX = 0, velocityY = 0) => {
      const flyX = decision === "pass" ? -520 : decision === "interested" ? 520 : 0;
      const flyY = decision === "priority" ? -520 : 0;
      if (reduceMotion) {
        commit(decision);
        return;
      }
      // Gesture fling keeps slight bounce; button twin (v≈0) settles with zero bounce.
      const fromGesture = Math.abs(velocityX) + Math.abs(velocityY) > 40;
      const base = fromGesture ? SPRING_FLY : { damping: 24, stiffness: 260, mass: 0.85 };
      dx.value = withSpring(flyX, { ...base, velocity: velocityX });
      dy.value = withSpring(flyY, { ...base, velocity: velocityY }, (finished) => {
        if (finished) runOnJS(commit)(decision);
      });
    },
    [commit, dx, dy, reduceMotion],
  );

  const openJob = useCallback(
    (jobId: string) => {
      router.push(`/job/${jobId}`);
    },
    [router],
  );

  const pan = Gesture.Pan()
    .onUpdate((e) => {
      dx.value = e.translationX;
      dy.value = e.translationY;
      // stamp opacity: full at 100px (handoff) — inlined for UI-thread worklet
      yesO.value = Math.max(0, Math.min(1, e.translationX / 100));
      noO.value = Math.max(0, Math.min(1, -e.translationX / 100));
      prioO.value = Math.max(0, Math.min(1, -e.translationY / 100));
      if (Math.abs(e.translationX) > 110 || e.translationY < -130) {
        runOnJS(onThresholdCross)();
      }
    })
    .onEnd((e) => {
      // Distance OR velocity dismiss (gestures skill). Keep thresholds in sync with decideFromPan.
      let decision: Decision | null = null;
      const fastX = Math.abs(e.velocityX) > 900;
      const fastUp = e.velocityY < -900;
      if (Math.abs(e.translationX) > 110 || (fastX && Math.abs(e.translationX) > 40)) {
        const towardRight = Math.abs(e.translationX) > 40 ? e.translationX > 0 : e.velocityX > 0;
        decision = towardRight ? "interested" : "pass";
      } else if (e.translationY < -130 || (fastUp && e.translationY < -40)) {
        decision = "priority";
      }
      if (decision) {
        runOnJS(flyThenCommit)(decision, e.velocityX, e.velocityY);
        return;
      }
      runOnJS(resetThreshold)();
      if (reduceMotionSV.value) {
        dx.value = 0;
        dy.value = 0;
        yesO.value = 0;
        noO.value = 0;
        prioO.value = 0;
        return;
      }
      // Fast snap-back — slow return feels like the UI arguing with the user.
      dx.value = withSpring(0, { ...SPRING_SNAP, velocity: e.velocityX });
      dy.value = withSpring(0, { ...SPRING_SNAP, velocity: e.velocityY });
      yesO.value = withSpring(0, SPRING_SNAP);
      noO.value = withSpring(0, SPRING_SNAP);
      prioO.value = withSpring(0, SPRING_SNAP);
    });
  const cardStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: dx.value },
      { translateY: dy.value },
      { rotate: `${dx.value / 18}deg` },
      { scale: frontScale.value },
    ],
  }));

  const yesStyle = useAnimatedStyle(() => ({ opacity: yesO.value }));
  const noStyle = useAnimatedStyle(() => ({ opacity: noO.value }));
  const prioStyle = useAnimatedStyle(() => ({ opacity: prioO.value }));

  // Shown under the deck and on the empty state, so the last card can be undone too.
  const undoToast = state.toast ? (
    <Animated.View
      entering={reduceMotion ? undefined : FadeInDown.duration(200)}
      exiting={reduceMotion ? undefined : FadeOutDown.duration(140)}
      style={styles.toast}
      accessibilityRole="summary"
    >
      {/* Keyed on the text: when the server's answer replaces "Saved as interested", the new line fades in. */}
      <Animated.Text
        key={state.toast}
        entering={reduceMotion ? undefined : FadeIn.duration(180).easing(easeOutStrong)}
        style={styles.toastText}
      >
        {state.toast}
      </Animated.Text>
      {state.toast === NOT_OPEN_TOAST && onSeeSimilar && state.history.at(-1) ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="See similar roles open to you"
          hitSlop={8}
          onPress={() => onSeeSimilar(state.history.at(-1)!.jobId)}
        >
          <Text style={styles.undo}>See similar</Text>
        </Pressable>
      ) : null}
      <Pressable
        testID="discover-undo"
        accessibilityRole="button"
        accessibilityLabel="Undo"
        onPress={() => {
          hapticSuccess();
          const last = state.history[state.history.length - 1];
          if (last) onUndo?.(last.jobId);
          setState(undoDecision);
          // Animated undo: the card flies back from the side it left. Springs, so a
          // new drag mid-return takes over (interruptible).
          if (last && !reduceMotion) {
            dx.value = last.decision === "pass" ? -520 : last.decision === "interested" ? 520 : 0;
            dy.value = last.decision === "priority" ? -520 : 0;
            dx.value = withSpring(0, SPRING_SNAP);
            dy.value = withSpring(0, SPRING_SNAP);
          }
        }}
      >
        <Text style={styles.undo}>Undo</Text>
      </Pressable>
    </Animated.View>
  ) : null;

  if (isEmpty(state)) {
    return (
      <View style={[styles.empty, { borderColor: theme.line, backgroundColor: theme.paper }]}>
        <Text style={[styles.emptyTitle, { color: theme.ink }]}>{emptyTitle}</Text>
        <Text style={[styles.emptyBody, { color: theme.muted }]}>{emptyBody}</Text>
        <Pressable
          accessibilityRole="button"
          onPress={() => setState(createDeckState(jobs))}
          style={[styles.startOver, { backgroundColor: theme.ink }]}
        >
          <Text style={[styles.startOverText, { color: theme.surface }]}>{emptyPrimaryLabel}</Text>
        </Pressable>
        {emptySecondaryLabel && onEmptySecondary ? (
          <Pressable
            accessibilityRole="button"
            onPress={onEmptySecondary}
            style={[
              styles.emptySecondary,
              { borderColor: theme.line, backgroundColor: theme.surface },
            ]}
          >
            <Text style={[styles.emptySecondaryText, { color: theme.ink }]}>
              {emptySecondaryLabel}
            </Text>
          </Pressable>
        ) : null}
        {undoToast}
      </View>
    );
  }

  const current = jobs[state.index];
  if (!current) return null;

  return (
    <View style={styles.wrap} testID="discover-deck">
      <View style={styles.deck}>
        {jobs[state.index + 1] ? (
          <View style={[styles.backCard, { transform: [{ scale: 0.96 }] }]}>
            <SwipeCard job={jobs[state.index + 1]} fitHints={fitHints} />
          </View>
        ) : null}
        <GestureDetector gesture={pan}>
          <Animated.View style={[styles.frontCard, cardStyle]}>
            <SwipeCard
              job={current}
              fitHints={fitHints}
              onOpenDetails={() => openJob(current.id)}
            />
            <Animated.View pointerEvents="none" style={[styles.stampOverlay, yesStyle]}>
              <View style={styles.stampYes}>
                <Text style={styles.stampYesText}>INTERESTED</Text>
              </View>
            </Animated.View>
            <Animated.View pointerEvents="none" style={[styles.stampOverlay, noStyle]}>
              <View style={styles.stampNo}>
                <Text style={styles.stampNoText}>PASS</Text>
              </View>
            </Animated.View>
            <Animated.View pointerEvents="none" style={[styles.stampOverlay, prioStyle]}>
              <View style={styles.stampPrio}>
                <Text style={styles.stampPrioText}>PRIORITY</Text>
              </View>
            </Animated.View>
          </Animated.View>
        </GestureDetector>
      </View>

      <View style={styles.actions}>
        {undoToast}
        <Magnetic>
          <Pressable
            testID="discover-pass"
            accessibilityRole="button"
            accessibilityLabel="Pass"
            onPress={() => flyThenCommit("pass")}
            style={styles.btnPass}
          >
            <Text style={styles.btnPassX}>✕</Text>
          </Pressable>
        </Magnetic>
        <Magnetic>
          <Pressable
            testID="discover-priority-save"
            accessibilityRole="button"
            accessibilityLabel="Priority save"
            onPress={() => flyThenCommit("priority")}
            style={styles.btnPrio}
          >
            <Text style={styles.btnPrioIcon}>↑</Text>
          </Pressable>
        </Magnetic>
        <Magnetic>
          <Pressable
            testID="discover-interested"
            accessibilityRole="button"
            accessibilityLabel="Interested"
            onPress={() => flyThenCommit("interested")}
            style={styles.btnYes}
          >
            <Text style={styles.btnYesIcon}>✓</Text>
          </Pressable>
        </Magnetic>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1 },
  deck: { flex: 1, marginHorizontal: 24, marginTop: 8 },
  backCard: {
    ...StyleSheet.absoluteFill,
  },
  frontCard: {
    flex: 1,
  },
  stampOverlay: {
    ...StyleSheet.absoluteFill,
    zIndex: 3,
  },
  stampYes: {
    position: "absolute",
    top: 24,
    right: 24,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: radii.sm,
    borderWidth: 2,
    borderColor: colors.jade,
  },
  stampNo: {
    position: "absolute",
    top: 24,
    right: 24,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: radii.sm,
    borderWidth: 2,
    borderColor: colors.danger,
  },
  stampPrio: {
    position: "absolute",
    top: 24,
    left: 24,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: radii.sm,
    borderWidth: 2,
    borderColor: colors["on-tint-amber"],
  },
  stampYesText: {
    color: colors.jade,
    fontWeight: "700",
    fontSize: fontSizes.small,
    letterSpacing: 0.8,
  },
  stampNoText: {
    color: colors.danger,
    fontWeight: "700",
    fontSize: fontSizes.small,
    letterSpacing: 0.8,
  },
  stampPrioText: {
    color: colors["on-tint-amber"],
    fontWeight: "700",
    fontSize: fontSizes.small,
    letterSpacing: 0.8,
  },
  actions: {
    height: 112,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-evenly",
    paddingHorizontal: 48,
  },
  toast: {
    position: "absolute",
    left: 24,
    right: 24,
    top: -8,
    height: 40,
    paddingLeft: 16,
    paddingRight: 8,
    borderRadius: radii.button,
    backgroundColor: colors.ink,
    flexDirection: "row",
    alignItems: "center",
    zIndex: 5,
  },
  toastText: { flex: 1, color: colors.surface, fontSize: fontSizes.body },
  undo: {
    color: colors["jade-bright"],
    fontWeight: "600",
    fontSize: fontSizes.body,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  btnPass: {
    width: 64,
    height: 64,
    borderRadius: radii.tag,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.surface,
    alignItems: "center",
    justifyContent: "center",
  },
  btnPassX: { color: colors.danger, fontSize: fontSizes.heading, fontWeight: "700" },
  btnPrio: {
    width: 52,
    height: 52,
    borderRadius: radii.tag,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.surface,
    alignItems: "center",
    justifyContent: "center",
  },
  btnPrioIcon: { color: colors.ink, fontSize: fontSizes.heading, fontWeight: "700" },
  btnYes: {
    width: 64,
    height: 64,
    borderRadius: radii.tag,
    backgroundColor: colors.jade,
    alignItems: "center",
    justifyContent: "center",
  },
  btnYesIcon: { color: colors.surface, fontSize: fontSizes.title, fontWeight: "700" },
  empty: {
    flex: 1,
    marginHorizontal: 24,
    borderRadius: radii.swipeCard,
    borderWidth: 2,
    borderStyle: "dashed",
    borderColor: colors.line,
    alignItems: "center",
    justifyContent: "center",
    padding: 32,
    gap: 12,
  },
  emptyTitle: {
    fontFamily: "SpaceGrotesk_600SemiBold",
    fontSize: fontSizes.title,
    fontWeight: "600",
    color: colors.ink,
  },
  emptyBody: {
    fontSize: fontSizes.body,
    lineHeight: 22,
    color: colors.muted,
    textAlign: "center",
  },
  startOver: {
    height: 48,
    paddingHorizontal: 24,
    borderRadius: radii.button,
    justifyContent: "center",
  },
  startOverText: { fontWeight: "600", fontSize: fontSizes.body },
  emptySecondary: {
    height: 48,
    paddingHorizontal: 24,
    borderRadius: radii.button,
    borderWidth: 1,
    justifyContent: "center",
  },
  emptySecondaryText: { fontWeight: "600", fontSize: fontSizes.body },
});
