import { userFacingApiError } from "@/lib/apiErrors";
import { EnterUp } from "@/components/job/EnterUp";
import { apiGet, apiPost } from "@/lib/api";
import { hapticLight } from "@/lib/haptics";
import { easeOutStrong } from "@/lib/motion/easing";
import { useReducedMotion } from "@/lib/motion/useReducedMotion";
import { useThemeColors, type ThemeColors } from "@/lib/theme/colors";
import { useSessionStore } from "@/stores/session";
import { space } from "@hireasian/tokens";
import { useRouter } from "expo-router";
import type { ComponentProps } from "react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { fontSizes, radii } from "@/lib/theme/type";

const CHIPS = [
  "Which jobs should I apply to?",
  "How can I improve my resume?",
  "How should I prepare for this interview?",
] as const;

type ChatReply = {
  answer: string;
  facts: string[];
  recommendations: string[];
  disclaimer: string;
};

type ChatResponse = {
  conversation_id: string;
  reply: ChatReply;
};

type ChatMessage = {
  id: number;
  role: "user" | "assistant";
  content: string;
  facts?: string[];
  recommendations?: string[];
  disclaimer?: string;
  /** Set on a user turn whose request failed — offers Retry + Copy. */
  error?: string;
};

type ScrollViewHandle = NonNullable<ComponentProps<typeof ScrollView>["ref"]> extends infer R
  ? R extends { current: infer T }
    ? NonNullable<T>
    : never
  : never;

type Banner = { message: string; retry?: () => void };

/** Three-dot "assistant is working" indicator. Reduced motion = static dots. */
function TypingDots({ color }: { color: string }) {
  const reduceMotion = useReducedMotion();
  const a = useSharedValue(0.35);
  const b = useSharedValue(0.35);
  const c = useSharedValue(0.35);

  useEffect(() => {
    if (reduceMotion) {
      a.value = 0.6;
      b.value = 0.6;
      c.value = 0.6;
      return;
    }
    const pulse = (delay: number) =>
      withDelay(
        delay,
        withRepeat(
          withSequence(
            withTiming(1, { duration: 320, easing: easeOutStrong }),
            withTiming(0.35, { duration: 320, easing: easeOutStrong }),
          ),
          -1,
          false,
        ),
      );
    a.value = pulse(0);
    b.value = pulse(140);
    c.value = pulse(280);
  }, [a, b, c, reduceMotion]);

  const sa = useAnimatedStyle(() => ({ opacity: a.value }));
  const sb = useAnimatedStyle(() => ({ opacity: b.value }));
  const sc = useAnimatedStyle(() => ({ opacity: c.value }));
  const dot = { width: 8, height: 8, borderRadius: radii.tag, backgroundColor: color } as const;

  return (
    <View style={{ flexDirection: "row", gap: 6, alignItems: "center" }}>
      <Animated.View style={[dot, sa]} />
      <Animated.View style={[dot, sb]} />
      <Animated.View style={[dot, sc]} />
    </View>
  );
}

async function copyText(text: string): Promise<void> {
  // No clipboard dep in this build: web uses the Clipboard API, native uses the
  // share sheet (which has a Copy action).
  if (Platform.OS === "web" && typeof navigator !== "undefined" && navigator.clipboard) {
    await navigator.clipboard.writeText(text);
    return;
  }
  await Share.share({ message: text });
}

export default function CareerScreen() {
  const theme = useThemeColors();
  const styles = useMemo(() => makeStyles(theme), [theme]);
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const accessToken = useSessionStore((s) => s.accessToken);
  const [banner, setBanner] = useState<Banner | null>(null);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const nextId = useRef(1);
  const scrollRef = useRef<ScrollViewHandle>(null);

  const newId = () => nextId.current++;

  const ask = useCallback(
    async (message: string, retryOfId?: number) => {
      const text = message.trim();
      if (!text || busy) return;
      if (!accessToken) {
        router.push("/welcome");
        return;
      }
      setBusy(true);
      setBanner(null);
      const userId = newId();
      setMessages((m) => [
        ...(retryOfId != null ? m.filter((x) => x.id !== retryOfId) : m),
        { id: userId, role: "user", content: text },
      ]);
      setInput("");
      try {
        const body = await apiPost<ChatResponse>("/api/v1/assistant/chat", {
          message: text,
          conversation_id: conversationId,
        });
        setConversationId(body.conversation_id);
        const reply = body.reply;
        setMessages((m) => [
          ...m,
          {
            id: newId(),
            role: "assistant",
            content: reply.answer,
            facts: reply.facts?.length ? reply.facts : undefined,
            recommendations: reply.recommendations?.length
              ? reply.recommendations
              : undefined,
            disclaimer:
              reply.disclaimer ||
              "Advisory only — not a hire chance. We only cite facts the API returns.",
          },
        ]);
      } catch (e) {
        const msg = userFacingApiError(e, "Assistant unavailable");
        setMessages((m) =>
          m.map((x) => (x.id === userId ? { ...x, error: msg } : x)),
        );
      } finally {
        setBusy(false);
      }
    },
    [accessToken, busy, conversationId, router],
  );

  const loadRecs = useCallback(async (): Promise<void> => {
    if (!accessToken) {
      router.push("/welcome");
      return;
    }
    try {
      const body = await apiGet<{ data: { title: string; company_name: string; reason: string }[] }>(
        "/api/v1/recommendations?mode=best&limit=3",
      );
      const lines = body.data.map(
        (r, i) => `${i + 1}. ${r.title} @ ${r.company_name} — ${r.reason}`,
      );
      setMessages((m) => [
        ...m,
        {
          id: newId(),
          role: "assistant",
          content:
            lines.length > 0
              ? "Top explainable matches:\n" + lines.join("\n")
              : "No recommendations yet — add skills and preferences first.",
          disclaimer:
            "Fit reasons from /recommendations only — never a chance of getting hired.",
        },
      ]);
    } catch (e) {
      setBanner({
        message: userFacingApiError(e, "Could not load recommendations"),
        retry: () => void loadRecsRef.current(),
      });
    }
  }, [accessToken, router]);
  const loadRecsRef = useRef(loadRecs);
  loadRecsRef.current = loadRecs;

  const onCopy = useCallback(async (text: string) => {
    hapticLight();
    try {
      await copyText(text);
    } catch {
      // User dismissed the share sheet or clipboard is unavailable.
    }
  }, []);

  return (
    <KeyboardAvoidingView
      style={[styles.screen, { paddingTop: insets.top + 8 }]}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <View style={styles.header}>
        <Text style={styles.title} accessibilityRole="header">
          AI Career
        </Text>
        <Text style={styles.disclaimer}>Can make mistakes</Text>
      </View>

      <ScrollView
        ref={scrollRef}
        style={styles.flex}
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        onContentSizeChange={() => {
          if (messages.length > 0 || busy) scrollRef.current?.scrollToEnd({ animated: true });
        }}
      >
        <EnterUp style={styles.weekCard}>
          <Text style={styles.weekKicker}>This week</Text>
          <Text style={styles.weekTip}>
            Ask about matches, skill gaps, or resume improvements. Answers separate
            verified profile facts from advisory recommendations.
          </Text>
          <Pressable
            accessibilityRole="button"
            onPress={() => void loadRecs()}
            style={styles.weekBtn}
          >
            <Text style={styles.weekBtnText}>Show best matches</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Open Career Potential"
            onPress={() => router.push("/career-potential")}
            style={[styles.weekBtn, styles.weekBtnGhost]}
          >
            <Text style={[styles.weekBtnText, { color: theme.jade }]}>
              Open Career Potential
            </Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Mock interview practice"
            onPress={() => router.push("/career/mock-interview")}
            style={[styles.weekBtn, styles.weekBtnGhost]}
          >
            <Text style={[styles.weekBtnText, { color: theme.jade }]}>
              Mock interview (text)
            </Text>
          </Pressable>
        </EnterUp>

        {banner ? (
          <View style={styles.banner} accessibilityRole="alert" accessibilityLiveRegion="polite">
            <Text style={styles.bannerText}>{banner.message}</Text>
            {banner.retry ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Retry"
                onPress={() => {
                  const retry = banner.retry;
                  setBanner(null);
                  retry?.();
                }}
                style={styles.bannerAction}
              >
                <Text style={styles.bannerActionText}>Retry</Text>
              </Pressable>
            ) : null}
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Dismiss"
              onPress={() => setBanner(null)}
              style={styles.bannerClose}
            >
              <Text style={styles.bannerCloseText}>✕</Text>
            </Pressable>
          </View>
        ) : null}

        <Text style={styles.chipsLabel}>Quick prompts</Text>
        <View style={styles.chips}>
          {CHIPS.map((label) => (
            <Pressable
              key={label}
              accessibilityRole="button"
              disabled={busy}
              onPress={() => void ask(label)}
              style={[styles.chip, busy && styles.chipDisabled]}
            >
              <Text style={styles.chipText}>{label}</Text>
            </Pressable>
          ))}
        </View>

        {messages.length === 0 && !busy ? (
          <View style={styles.empty} accessibilityRole="summary">
            <Text style={styles.emptyTitle}>No messages yet</Text>
            <Text style={styles.emptyBody}>
              Use a quick prompt or ask about matches, skill gaps, interview prep, or your resume.
              Verified facts stay separate from suggestions.
            </Text>
          </View>
        ) : null}

        {messages.map((m) => (
          <EnterUp
            key={m.id}
            style={[styles.bubbleRow, m.role === "user" ? styles.rowUser : styles.rowBot]}
          >
            <View
              style={[
                styles.bubble,
                m.role === "user" ? styles.bubbleUser : styles.bubbleBot,
                m.error ? styles.bubbleFailed : null,
              ]}
            >
              <Text style={m.role === "user" ? styles.bubbleUserText : styles.bubbleBotText}>
                {m.content}
              </Text>
              {m.role === "assistant" && m.facts?.length ? (
                <View style={styles.citeBlock}>
                  <Text style={styles.citeLabel}>From your profile / resume</Text>
                  {m.facts.map((f) => (
                    <Text key={f} style={styles.citeChip}>
                      {f}
                    </Text>
                  ))}
                </View>
              ) : null}
              {m.role === "assistant" && m.recommendations?.length ? (
                <View style={styles.citeBlock}>
                  <Text style={styles.citeLabel}>Suggestions (not auto-applied)</Text>
                  {m.recommendations.map((r) => (
                    <Text key={r} style={styles.citeChip}>
                      {r}
                    </Text>
                  ))}
                </View>
              ) : null}
              {m.role === "assistant" && m.disclaimer ? (
                <Text style={styles.citeDisclaimer}>{m.disclaimer}</Text>
              ) : null}
            </View>

            {m.role === "assistant" ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Copy this answer"
                onPress={() => void onCopy(m.content)}
                style={styles.miniAction}
              >
                <Text style={styles.miniActionText}>Copy</Text>
              </Pressable>
            ) : null}

            {m.role === "user" && m.error ? (
              <View style={styles.failedRow} accessibilityRole="alert">
                <Text style={styles.failedText} numberOfLines={2}>
                  Didn’t send: {m.error}
                </Text>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Retry sending this message"
                  disabled={busy}
                  onPress={() => void ask(m.content, m.id)}
                  style={styles.miniAction}
                >
                  <Text style={[styles.miniActionText, { color: theme.jade }]}>Retry</Text>
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Copy your message"
                  onPress={() => void onCopy(m.content)}
                  style={styles.miniAction}
                >
                  <Text style={styles.miniActionText}>Copy</Text>
                </Pressable>
              </View>
            ) : null}
          </EnterUp>
        ))}

        {busy ? (
          <EnterUp style={[styles.bubbleRow, styles.rowBot]}>
            <View
              style={[styles.bubble, styles.bubbleBot, styles.typing]}
              accessibilityRole="progressbar"
              accessibilityLabel="Assistant is thinking"
            >
              <TypingDots color={theme.muted} />
              <Text style={styles.typingText}>Thinking…</Text>
            </View>
          </EnterUp>
        ) : null}
      </ScrollView>

      <View style={[styles.composer, { paddingBottom: 12 }]}>
        <TextInput
          accessibilityLabel="Ask the career assistant"
          value={input}
          onChangeText={setInput}
          placeholder="Ask about jobs, skills, or your resume"
          placeholderTextColor={theme.muted}
          style={styles.input}
          editable={!busy}
          returnKeyType="send"
          onSubmitEditing={() => void ask(input)}
        />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Send"
          onPress={() => void ask(input)}
          style={[styles.send, (!input.trim() || busy) && styles.sendDisabled]}
          disabled={!input.trim() || busy}
        >
          <Text style={styles.sendText}>Send</Text>
        </Pressable>
      </View>
    </KeyboardAvoidingView>
  );
}

function makeStyles(theme: ThemeColors) {
  const screenX = parseInt(space.screenX, 10);
  return StyleSheet.create({
    screen: { flex: 1, backgroundColor: theme.paper },
    flex: { flex: 1 },
    header: {
      height: 56,
      paddingHorizontal: screenX,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
    },
    title: {
      fontFamily: "SpaceGrotesk_700Bold",
      fontSize: fontSizes.title,
      fontWeight: "700",
      letterSpacing: -0.72,
      color: theme.ink,
    },
    disclaimer: { fontSize: fontSizes.label, color: theme.muted },
    scroll: {
      paddingHorizontal: screenX,
      paddingTop: 8,
      paddingBottom: 16,
      gap: 16,
    },
    weekCard: {
      padding: 20,
      borderRadius: radii.card,
      backgroundColor: theme.surfaceElevated,
      borderWidth: 1,
      borderColor: theme.line,
      gap: 12,
      flexShrink: 0,
    },
    weekKicker: {
      fontSize: fontSizes.label,
      fontWeight: "600",
      letterSpacing: 0.96,
      textTransform: "uppercase",
      color: theme.muted,
    },
    weekTip: {
      fontSize: fontSizes.body,
      lineHeight: 22,
      color: theme.ink,
    },
    weekBtn: {
      alignSelf: "flex-start",
      minHeight: 44,
      paddingHorizontal: 14,
      borderRadius: radii.button,
      backgroundColor: theme.jade,
      justifyContent: "center",
    },
    weekBtnGhost: {
      backgroundColor: theme.paper,
      borderWidth: 1,
      borderColor: theme.line,
    },
    weekBtnText: { color: theme.surface, fontWeight: "600", fontSize: fontSizes.body },
    banner: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
      padding: 14,
      borderRadius: radii.button,
      backgroundColor: theme["tint-amber"],
      flexShrink: 0,
    },
    bannerText: {
      flex: 1,
      fontSize: fontSizes.small,
      lineHeight: 20,
      color: theme["on-tint-amber"],
    },
    bannerAction: {
      minHeight: 44,
      paddingHorizontal: 8,
      alignItems: "center",
      justifyContent: "center",
    },
    bannerActionText: { fontSize: fontSizes.small, fontWeight: "700", color: theme["on-tint-amber"] },
    bannerClose: {
      width: 44,
      height: 44,
      alignItems: "center",
      justifyContent: "center",
      marginVertical: -10,
      marginRight: -10,
    },
    bannerCloseText: { fontSize: fontSizes.lead, color: theme["on-tint-amber"] },
    empty: {
      padding: 16,
      borderRadius: radii.button,
      borderWidth: 1,
      borderColor: theme.line,
      backgroundColor: theme.surface,
      gap: 8,
      flexShrink: 0,
    },
    emptyTitle: {
      fontFamily: "SpaceGrotesk_700Bold",
      fontSize: fontSizes.lead,
      fontWeight: "700",
      color: theme.ink,
    },
    emptyBody: {
      fontSize: fontSizes.small,
      lineHeight: 20,
      color: theme.muted,
    },
    chipsLabel: {
      fontSize: fontSizes.label,
      fontWeight: "600",
      letterSpacing: 0.96,
      textTransform: "uppercase",
      color: theme.muted,
    },
    chips: { flexDirection: "row", flexWrap: "wrap", gap: 8, flexShrink: 0 },
    chip: {
      minHeight: 44,
      paddingHorizontal: 14,
      paddingVertical: 8,
      borderRadius: radii.tag,
      borderWidth: 1,
      borderColor: theme.line,
      backgroundColor: theme.surface,
      justifyContent: "center",
      maxWidth: "100%",
    },
    chipDisabled: { opacity: 0.5 },
    chipText: { fontSize: fontSizes.small, fontWeight: "500", color: theme.ink },
    bubbleRow: { gap: 4, flexShrink: 0 },
    rowUser: { alignItems: "flex-end" },
    rowBot: { alignItems: "flex-start" },
    bubble: {
      padding: 14,
      borderRadius: radii.button,
      flexShrink: 0,
    },
    bubbleUser: {
      backgroundColor: theme.jade,
      maxWidth: "90%",
    },
    bubbleFailed: { opacity: 0.7, borderWidth: 1, borderColor: theme.danger },
    bubbleBot: {
      backgroundColor: theme.surface,
      borderWidth: 1,
      borderColor: theme.line,
      maxWidth: "95%",
    },
    bubbleUserText: { color: theme.surface, fontSize: fontSizes.body, lineHeight: 20 },
    bubbleBotText: { color: theme.ink, fontSize: fontSizes.body, lineHeight: 20 },
    typing: { flexDirection: "row", alignItems: "center", gap: 10 },
    typingText: { fontSize: fontSizes.small, color: theme.muted },
    miniAction: {
      minHeight: 44,
      minWidth: 44,
      paddingHorizontal: 10,
      alignItems: "center",
      justifyContent: "center",
    },
    miniActionText: { fontSize: fontSizes.small, fontWeight: "600", color: theme.muted },
    failedRow: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "flex-end",
      flexWrap: "wrap",
      maxWidth: "95%",
    },
    failedText: { flexShrink: 1, fontSize: fontSizes.label, color: theme.danger },
    citeBlock: { marginTop: 10, gap: 4 },
    citeLabel: {
      fontSize: fontSizes.label,
      fontWeight: "600",
      letterSpacing: 0.4,
      textTransform: "uppercase",
      color: theme.muted,
    },
    citeChip: {
      fontSize: fontSizes.label,
      lineHeight: 18,
      color: theme.ink,
      paddingVertical: 4,
      paddingHorizontal: 8,
      borderRadius: radii.sm,
      backgroundColor: theme.paper,
      overflow: "hidden",
    },
    citeDisclaimer: {
      marginTop: 8,
      fontSize: fontSizes.label,
      lineHeight: 16,
      color: theme.muted,
    },
    composer: {
      flexDirection: "row",
      gap: 8,
      alignItems: "center",
      paddingHorizontal: screenX,
      paddingTop: 10,
      borderTopWidth: 1,
      borderTopColor: theme.divider,
      backgroundColor: theme.paper,
      flexShrink: 0,
    },
    input: {
      flex: 1,
      minHeight: 44,
      borderWidth: 1,
      borderColor: theme.line,
      borderRadius: radii.button,
      paddingHorizontal: 12,
      backgroundColor: theme.surface,
      color: theme.ink,
      fontSize: fontSizes.body,
    },
    send: {
      minHeight: 44,
      paddingHorizontal: 16,
      borderRadius: radii.button,
      backgroundColor: theme.jade,
      justifyContent: "center",
    },
    sendDisabled: { opacity: 0.4 },
    sendText: { color: theme.surface, fontWeight: "600" },
  });
}
