import { SwipeCard, type SwipeCardJob } from "@/components/discover/SwipeCard";
import {
  applyDecision,
  createDeckState,
  isEmpty,
  undoDecision,
  type Decision,
  type DeckState,
} from "@/lib/discover/deck";
import { colors } from "@hireasian/tokens";
import { useCallback, useEffect, useState } from "react";
import { AccessibilityInfo, Pressable, StyleSheet, Text, View } from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Animated, {
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from "react-native-reanimated";

type Props = {
  jobs: SwipeCardJob[];
  onDecision?: (jobId: string, decision: Decision) => void;
};

export function SwipeDeck({ jobs, onDecision }: Props) {
  const [state, setState] = useState<DeckState>(() => createDeckState(jobs));
  const [reduceMotion, setReduceMotion] = useState(false);
  const dx = useSharedValue(0);
  const dy = useSharedValue(0);
  const yesO = useSharedValue(0);
  const noO = useSharedValue(0);

  useEffect(() => {
    setState(createDeckState(jobs));
    dx.value = 0;
    dy.value = 0;
    yesO.value = 0;
    noO.value = 0;
  }, [jobs, dx, dy, yesO, noO]);

  useEffect(() => {
    void AccessibilityInfo.isReduceMotionEnabled().then(setReduceMotion);
  }, []);

  const commit = useCallback(
    (decision: Decision) => {
      setState((prev) => {
        if (prev.index >= prev.jobs.length) return prev;
        const jobId = prev.jobs[prev.index].id;
        onDecision?.(jobId, decision);
        return applyDecision(prev, decision);
      });
      dx.value = 0;
      dy.value = 0;
      yesO.value = 0;
      noO.value = 0;
    },
    [dx, dy, yesO, noO, onDecision],
  );

  const flyThenCommit = useCallback(
    (decision: Decision) => {
      const flyX = decision === "pass" ? -520 : decision === "interested" ? 520 : 0;
      const flyY = decision === "priority" ? -520 : 0;
      const duration = reduceMotion ? 0 : 320;
      dx.value = withTiming(flyX, { duration });
      dy.value = withTiming(flyY, { duration }, (finished) => {
        if (finished) runOnJS(commit)(decision);
      });
    },
    [commit, dx, dy, reduceMotion],
  );

  const pan = Gesture.Pan()
    .onUpdate((e) => {
      dx.value = e.translationX;
      dy.value = e.translationY;
      // stamp opacity: full at 100px (handoff) — inlined for UI-thread worklet
      yesO.value = Math.max(0, Math.min(1, e.translationX / 100));
      noO.value = Math.max(0, Math.min(1, -e.translationX / 100));
    })
    .onEnd((e) => {
      // thresholds inlined for UI-thread worklet; keep in sync with decideFromPan
      let decision: Decision | null = null;
      if (Math.abs(e.translationX) > 110) {
        decision = e.translationX > 0 ? "interested" : "pass";
      } else if (e.translationY < -130) {
        decision = "priority";
      }
      if (decision) {
        runOnJS(flyThenCommit)(decision);
        return;
      }
      dx.value = withSpring(0);
      dy.value = withSpring(0);
      yesO.value = withSpring(0);
      noO.value = withSpring(0);
    });

  const cardStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: dx.value },
      { translateY: dy.value },
      { rotate: `${dx.value / 18}deg` },
    ],
  }));

  const yesStyle = useAnimatedStyle(() => ({ opacity: yesO.value }));
  const noStyle = useAnimatedStyle(() => ({ opacity: noO.value }));

  if (isEmpty(state)) {
    return (
      <View style={styles.empty}>
        <Text style={styles.emptyTitle}>You're caught up</Text>
        <Text style={styles.emptyBody}>
          New matches arrive each morning. Start over to review this deck again.
        </Text>
        <Pressable
          accessibilityRole="button"
          onPress={() => setState(createDeckState(jobs))}
          style={styles.startOver}
        >
          <Text style={styles.startOverText}>Start over</Text>
        </Pressable>
      </View>
    );
  }

  const current = jobs[state.index];
  if (!current) return null;

  return (
    <View style={styles.wrap}>
      <View style={styles.deck}>
        {jobs[state.index + 1] ? (
          <View style={[styles.backCard, { transform: [{ scale: 0.96 }] }]}>
            <SwipeCard job={jobs[state.index + 1]} />
          </View>
        ) : null}
        <GestureDetector gesture={pan}>
          <Animated.View style={[styles.frontCard, cardStyle]}>
            <SwipeCard job={current} />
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
          </Animated.View>
        </GestureDetector>
      </View>

      <View style={styles.actions}>
        {state.toast ? (
          <View style={styles.toast} accessibilityRole="summary">
            <Text style={styles.toastText}>{state.toast}</Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Undo"
              onPress={() => setState((s) => undoDecision(s))}
            >
              <Text style={styles.undo}>Undo</Text>
            </Pressable>
          </View>
        ) : null}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Pass"
          onPress={() => flyThenCommit("pass")}
          style={styles.btnPass}
        >
          <Text style={styles.btnPassX}>✕</Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Priority save"
          onPress={() => flyThenCommit("priority")}
          style={styles.btnPrio}
        >
          <Text style={styles.btnPrioIcon}>↑</Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Interested"
          onPress={() => flyThenCommit("interested")}
          style={styles.btnYes}
        >
          <Text style={styles.btnYesIcon}>✓</Text>
        </Pressable>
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
    borderRadius: 8,
    borderWidth: 2,
    borderColor: colors.jade,
  },
  stampNo: {
    position: "absolute",
    top: 24,
    right: 24,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 2,
    borderColor: colors.danger,
  },
  stampYesText: {
    color: colors.jade,
    fontWeight: "700",
    fontSize: 13,
    letterSpacing: 0.8,
  },
  stampNoText: {
    color: colors.danger,
    fontWeight: "700",
    fontSize: 13,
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
    borderRadius: 12,
    backgroundColor: colors.ink,
    flexDirection: "row",
    alignItems: "center",
    zIndex: 5,
  },
  toastText: { flex: 1, color: colors.surface, fontSize: 14 },
  undo: {
    color: colors["jade-bright"],
    fontWeight: "600",
    fontSize: 14,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  btnPass: {
    width: 64,
    height: 64,
    borderRadius: 32,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.surface,
    alignItems: "center",
    justifyContent: "center",
  },
  btnPassX: { color: colors.danger, fontSize: 22, fontWeight: "700" },
  btnPrio: {
    width: 52,
    height: 52,
    borderRadius: 26,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.surface,
    alignItems: "center",
    justifyContent: "center",
  },
  btnPrioIcon: { color: colors.ink, fontSize: 22, fontWeight: "700" },
  btnYes: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: colors.jade,
    alignItems: "center",
    justifyContent: "center",
  },
  btnYesIcon: { color: colors.surface, fontSize: 24, fontWeight: "700" },
  empty: {
    flex: 1,
    marginHorizontal: 24,
    borderRadius: 24,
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
    fontSize: 24,
    fontWeight: "600",
    color: colors.ink,
  },
  emptyBody: {
    fontSize: 15,
    lineHeight: 22,
    color: colors.muted,
    textAlign: "center",
  },
  startOver: {
    height: 48,
    paddingHorizontal: 24,
    borderRadius: 12,
    backgroundColor: colors.ink,
    justifyContent: "center",
  },
  startOverText: { color: colors.surface, fontWeight: "600", fontSize: 15 },
});
