import { EnterUp } from "@/components/job/EnterUp";
import { apiGet, apiPost } from "@/lib/api";
import { useSessionStore } from "@/stores/session";
import { colors, fontSize, radius, space } from "@hireasian/tokens";
import { useRouter } from "expo-router";
import { useCallback, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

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
  role: "user" | "assistant";
  content: string;
  facts?: string[];
  recommendations?: string[];
  disclaimer?: string;
};

export default function CareerScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const accessToken = useSessionStore((s) => s.accessToken);
  const [banner, setBanner] = useState<string | null>(null);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);

  const ask = useCallback(
    async (message: string) => {
      const text = message.trim();
      if (!text || busy) return;
      if (!accessToken) {
        router.push("/welcome");
        return;
      }
      setBusy(true);
      setBanner(null);
      setMessages((m) => [...m, { role: "user", content: text }]);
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
        setBanner(e instanceof Error ? e.message : "Assistant unavailable");
      } finally {
        setBusy(false);
      }
    },
    [accessToken, busy, conversationId, router],
  );

  const loadRecs = useCallback(async () => {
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
      setBanner(e instanceof Error ? e.message : "Could not load recommendations");
    }
  }, [accessToken, router]);

  return (
    <View style={[styles.screen, { paddingTop: insets.top + 8 }]}>
      <View style={styles.header}>
        <Text style={styles.title} accessibilityRole="header">
          AI Career
        </Text>
        <Text style={styles.disclaimer}>Can make mistakes</Text>
      </View>

      <ScrollView
        contentContainerStyle={[
          styles.scroll,
          { paddingBottom: insets.bottom + 24 },
        ]}
        showsVerticalScrollIndicator={false}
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
            style={[styles.weekBtn, { marginTop: 8, backgroundColor: colors.paper }]}
          >
            <Text style={[styles.weekBtnText, { color: colors.jade }]}>
              Open Career Potential
            </Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Mock interview practice"
            onPress={() => router.push("/career/mock-interview")}
            style={[styles.weekBtn, { marginTop: 8, backgroundColor: colors.paper }]}
          >
            <Text style={[styles.weekBtnText, { color: colors.jade }]}>
              Mock interview (text)
            </Text>
          </Pressable>
        </EnterUp>

        {banner ? (
          <View style={styles.banner} accessibilityRole="alert" accessibilityLiveRegion="polite">
            <Text style={styles.bannerText}>{banner}</Text>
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
              onPress={() => void ask(label)}
              style={styles.chip}
            >
              <Text style={styles.chipText}>{label}</Text>
            </Pressable>
          ))}
        </View>

        {messages.length === 0 && !busy ? (
          <View style={styles.empty} accessibilityRole="text">
            <Text style={styles.emptyTitle}>No messages yet</Text>
            <Text style={styles.emptyBody}>
              Use a quick prompt or ask about matches, skill gaps, interview prep, or your resume.
              Verified facts stay separate from suggestions.
            </Text>
          </View>
        ) : null}

        {messages.map((m, idx) => (
          <View
            key={`${m.role}-${idx}`}
            style={[styles.bubble, m.role === "user" ? styles.bubbleUser : styles.bubbleBot]}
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
        ))}

        {busy ? <ActivityIndicator color={colors.jade} accessibilityLabel="Assistant is thinking" /> : null}

        <View style={styles.composer}>
          <TextInput
            accessibilityLabel="Ask the career assistant"
            value={input}
            onChangeText={setInput}
            placeholder="Ask about jobs, skills, or your resume"
            placeholderTextColor={colors.muted}
            style={styles.input}
            editable={!busy}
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
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.paper },
  header: {
    height: 56,
    paddingHorizontal: parseInt(space.screenX, 10),
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  title: {
    fontFamily: "SpaceGrotesk_700Bold",
    fontSize: 24,
    fontWeight: "700",
    letterSpacing: -0.72,
    color: colors.ink,
  },
  disclaimer: { fontSize: 12, color: colors.muted },
  scroll: {
    paddingHorizontal: parseInt(space.screenX, 10),
    paddingTop: 8,
    gap: 16,
  },
  weekCard: {
    padding: 20,
    borderRadius: parseInt(radius.card, 10),
    backgroundColor: colors.ink,
    gap: 12,
    flexShrink: 0,
  },
  weekKicker: {
    fontSize: 12,
    fontWeight: "600",
    letterSpacing: 0.96,
    textTransform: "uppercase",
    color: colors.muted,
  },
  weekTip: {
    fontSize: parseInt(fontSize.body, 10),
    lineHeight: 22,
    color: colors.paper,
  },
  weekBtn: {
    alignSelf: "flex-start",
    height: 44,
    paddingHorizontal: 14,
    borderRadius: 12,
    backgroundColor: colors.jade,
    justifyContent: "center",
  },
  weekBtnText: { color: colors.surface, fontWeight: "600", fontSize: 14 },
  banner: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
    padding: 14,
    borderRadius: 14,
    backgroundColor: colors["tint-amber"],
    flexShrink: 0,
  },
  bannerText: {
    flex: 1,
    fontSize: 13,
    lineHeight: 20,
    color: colors["on-tint-amber"],
  },
  bannerClose: {
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
    margin: -10,
  },
  bannerCloseText: { fontSize: 16, color: colors["on-tint-amber"] },
  empty: {
    padding: 16,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.surface,
    gap: 8,
    flexShrink: 0,
  },
  emptyTitle: {
    fontFamily: "SpaceGrotesk_700Bold",
    fontSize: 16,
    fontWeight: "700",
    color: colors.ink,
  },
  emptyBody: {
    fontSize: 13,
    lineHeight: 20,
    color: colors.muted,
  },
  chipsLabel: {
    fontSize: 12,
    fontWeight: "600",
    letterSpacing: 0.96,
    textTransform: "uppercase",
    color: colors.muted,
  },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8, flexShrink: 0 },
  chip: {
    minHeight: 40,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.surface,
    justifyContent: "center",
    maxWidth: "100%",
  },
  chipText: { fontSize: 13, fontWeight: "500", color: colors.ink },
  bubble: {
    padding: 14,
    borderRadius: 16,
    flexShrink: 0,
  },
  bubbleUser: {
    alignSelf: "flex-end",
    backgroundColor: colors.jade,
    maxWidth: "90%",
  },
  bubbleBot: {
    alignSelf: "flex-start",
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
    maxWidth: "95%",
  },
  bubbleUserText: { color: colors.surface, fontSize: 14, lineHeight: 20 },
  bubbleBotText: { color: colors.ink, fontSize: 14, lineHeight: 20 },
  citeBlock: { marginTop: 10, gap: 4 },
  citeLabel: {
    fontSize: 11,
    fontWeight: "600",
    letterSpacing: 0.4,
    textTransform: "uppercase",
    color: colors.muted,
  },
  citeChip: {
    fontSize: 12,
    lineHeight: 18,
    color: colors.ink,
    paddingVertical: 4,
    paddingHorizontal: 8,
    borderRadius: 8,
    backgroundColor: colors.paper,
    overflow: "hidden",
  },
  citeDisclaimer: {
    marginTop: 8,
    fontSize: 11,
    lineHeight: 16,
    color: colors.muted,
  },
  composer: { flexDirection: "row", gap: 8, alignItems: "center", flexShrink: 0 },
  input: {
    flex: 1,
    minHeight: 44,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 14,
    paddingHorizontal: 12,
    backgroundColor: colors.surface,
    color: colors.ink,
    fontSize: 14,
  },
  send: {
    height: 44,
    paddingHorizontal: 16,
    borderRadius: 14,
    backgroundColor: colors.ink,
    justifyContent: "center",
  },
  sendDisabled: { opacity: 0.4 },
  sendText: { color: colors.surface, fontWeight: "600" },
});
