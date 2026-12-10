/**
 * AI assistant whose answers stream in as live HireAsian UI (OpenUI Lang via OpenUI Gateway).
 *
 * surface picks the server-side instructions: career (default), job_fit, resume, interview.
 * The API holds THESYS_API_KEY; this client only sends the conversation with the user's token.
 * React Native fetch has no readable body stream, so XHR onprogress delivers chunks (same as
 * OpenUI's Expo example).
 */
import { PressScale } from "@/components/motion/PressScale";
import { Icon } from "@/components/ui/Icon";
import { API_URL, DEVICE_ID } from "@/lib/api";
import { OFFLINE_USER_MESSAGE, userFacingApiError } from "@/lib/apiErrors";
import { answerLibrary } from "@/lib/openui/library";
import { toolProvider } from "@/lib/openui/tools";
import { useThemeColors } from "@/lib/theme/colors";
import { fontSizes } from "@/lib/theme/type";
import { getAccessToken } from "@/stores/session";
import { BuiltinActionType, Renderer, type ActionEvent } from "@openuidev/react-lang";
import { useRouter, type Href } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { KeyboardAvoidingView, Linking, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import Animated, { FadeInDown } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

export type Surface = "career" | "job_fit" | "resume" | "interview";
// sent: what the model gets when it differs from what the user sees (a form click carries its values).
type Turn = { id: string; role: "user" | "assistant"; content: string; sent?: string; streaming?: boolean; error?: string };

const STARTERS: Record<Surface, string[]> = {
  career: ["What should I focus on this week?", "Which roles fit me best right now?", "What skills would raise my matches?"],
  job_fit: ["Why is this my fit score?", "What would make me a stronger match?", "How do I explain the gap in my resume?"],
  resume: ["What's the weakest part of my resume?", "Rewrite my latest role with numbers", "Which keywords am I missing?"],
  interview: ["Give me 5 likely questions", "How should I answer 'tell me about yourself'?", "Score my last practice answer"],
};

const FAILED = "Couldn't get an answer. Try again.";

function streamChat(
  body: unknown,
  onChunk: (text: string, done: boolean) => void,
  onError: (message: string) => void,
): () => void {
  const xhr = new XMLHttpRequest();
  let seen = 0;
  let text = "";
  xhr.open("POST", `${API_URL}/api/v1/ui/assistant`, true);
  xhr.setRequestHeader("Content-Type", "application/json");
  xhr.setRequestHeader("X-Device-Id", DEVICE_ID);
  const token = getAccessToken();
  if (token) xhr.setRequestHeader("Authorization", `Bearer ${token}`);
  xhr.onprogress = () => {
    const chunk = xhr.responseText.slice(seen);
    seen = xhr.responseText.length;
    if (!chunk) return;
    text += chunk;
    onChunk(text, false);
  };
  xhr.onload = () => {
    text += xhr.responseText.slice(seen);
    if (xhr.status < 200 || xhr.status >= 300) {
      let message = "";
      try {
        const parsed = JSON.parse(xhr.responseText) as { error?: string; detail?: string };
        message = parsed.error || parsed.detail || "";
      } catch {}
      // Same rule as every screen: 4xx copy written for people shows, 429 and 5xx get calm copy.
      onError(userFacingApiError({ status: xhr.status, message, requestId: xhr.getResponseHeader("X-Request-Id") ?? undefined }, FAILED));
      return;
    }
    onChunk(text, true);
  };
  xhr.onerror = () => onError(OFFLINE_USER_MESSAGE);
  xhr.send(JSON.stringify(body));
  return () => xhr.abort();
}

export function AssistantScreen({ surface = "career", initial, contextId }: { surface?: Surface; initial?: string; contextId?: string }) {
  const theme = useThemeColors();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const [turns, setTurns] = useState<Turn[]>([]);
  const [draft, setDraft] = useState("");
  const cancelRef = useRef<(() => void) | null>(null);
  // ponytail: RN 0.88 ScrollView ref type is a mapped instance; only scrollToEnd is used.
  const scrollRef = useRef<any>(null);
  const busy = turns.some((t) => t.streaming);

  const send = useCallback(
    (message: string, sent?: string) => {
      const text = message.trim();
      if (!text || busy) return;
      const userTurn: Turn = { id: `u${Date.now()}`, role: "user", content: text, sent };
      const botId = `a${Date.now()}`;
      const history = [...turns.filter((t) => !t.error), userTurn].map((t) => ({ role: t.role, content: t.sent ?? t.content }));
      setTurns((prev) => [...prev, userTurn, { id: botId, role: "assistant", content: "", streaming: true }]);
      setDraft("");
      cancelRef.current = streamChat(
        { surface, context_id: contextId || null, messages: history },
        (content, done) =>
          setTurns((prev) => prev.map((t) => (t.id === botId ? { ...t, content, streaming: !done } : t))),
        (error) => setTurns((prev) => prev.map((t) => (t.id === botId ? { ...t, streaming: false, error } : t))),
      );
    },
    [busy, contextId, surface, turns],
  );

  // An entry point can open the assistant with a question already asked.
  const asked = useRef(false);
  useEffect(() => {
    if (initial && !asked.current) {
      asked.current = true;
      send(initial);
    }
  }, [initial, send]);
  useEffect(() => () => cancelRef.current?.(), []);

  const onAction = useCallback(
    (event: ActionEvent) => {
      const p = (event.params ?? {}) as Record<string, unknown>;
      if (event.type === BuiltinActionType.ContinueConversation) {
        const label = event.humanFriendlyMessage || String(p.context ?? "");
        send(label, event.formState ? `${label}\nForm values: ${JSON.stringify(event.formState)}` : undefined);
      } else if (event.type === BuiltinActionType.OpenUrl) {
        if (typeof p.url === "string" && p.url.startsWith("https://")) void Linking.openURL(p.url);
      } else if (event.type === "Navigate" && typeof p.href === "string" && p.href.startsWith("/") && !p.href.startsWith("//")) {
        router.push(p.href as Href);
      }
    },
    [router, send],
  );

  return (
    <KeyboardAvoidingView style={[styles.screen, { backgroundColor: theme.paper }]} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <View style={[styles.header, { paddingTop: insets.top + 8 }]}>
        <PressScale accessibilityRole="button" accessibilityLabel="Back" onPress={() => router.back()} style={[styles.iconBtn, { backgroundColor: theme.surface }]}>
          <View style={{ transform: [{ rotate: "180deg" }] }}>
            <Icon name="chevronRight" color={theme.ink} />
          </View>
        </PressScale>
        <Text style={[styles.headerTitle, { color: theme.ink }]}>HireAsian AI</Text>
        <View style={styles.iconBtn} />
      </View>

      <ScrollView
        ref={scrollRef}
        contentContainerStyle={styles.thread}
        onContentSizeChange={() => scrollRef.current?.scrollToEnd({ animated: true })}
        keyboardShouldPersistTaps="handled"
      >
        {turns.length === 0 ? (
          <View style={styles.intro}>
            <View style={[styles.introIcon, { backgroundColor: theme["tint-green"] }]}>
              <Icon name="sparkles" color={theme.jade} size={26} />
            </View>
            <Text style={[styles.introTitle, { color: theme.ink }]}>Ask about your search</Text>
            <Text style={[styles.introBody, { color: theme.muted }]}>
              Answers use your profile, matches and applications. Fit scores describe overlap, never your chance of being hired.
            </Text>
            <View style={styles.starters}>
              {STARTERS[surface].map((s) => (
                <Pressable key={s} accessibilityRole="button" onPress={() => send(s)} style={[styles.starter, { borderColor: theme.line, backgroundColor: theme.surface }]}>
                  <Text style={[styles.starterText, { color: theme.ink }]}>{s}</Text>
                </Pressable>
              ))}
            </View>
          </View>
        ) : null}

        {turns.map((t) =>
          t.role === "user" ? (
            <Animated.View key={t.id} entering={FadeInDown.duration(200)} style={[styles.userBubble, { backgroundColor: theme.ink }]}>
              <Text style={[styles.userText, { color: theme.paper }]}>{t.content}</Text>
            </Animated.View>
          ) : (
            <View key={t.id} style={styles.answer}>
              {t.content ? (
                <Renderer library={answerLibrary} response={t.content} isStreaming={Boolean(t.streaming)} toolProvider={toolProvider} onAction={onAction} />
              ) : t.streaming ? (
                <Text style={[styles.thinking, { color: theme.muted }]}>Thinking…</Text>
              ) : null}
              {t.error ? <Text style={[styles.error, { color: theme.danger }]}>{t.error}</Text> : null}
            </View>
          ),
        )}
      </ScrollView>

      <View style={[styles.composer, { paddingBottom: Math.max(insets.bottom, 12), borderTopColor: theme.line, backgroundColor: theme.paper }]}>
        <TextInput
          value={draft}
          onChangeText={setDraft}
          placeholder="Ask HireAsian AI"
          placeholderTextColor={theme.muted}
          style={[styles.input, { backgroundColor: theme.surface, color: theme.ink, borderColor: theme.line }]}
          returnKeyType="send"
          onSubmitEditing={() => send(draft)}
          editable={!busy}
          accessibilityLabel="Message"
        />
        <PressScale
          accessibilityRole="button"
          accessibilityLabel="Send"
          accessibilityState={{ disabled: busy || !draft.trim() }}
          disabled={busy || !draft.trim()}
          onPress={() => send(draft)}
          style={[styles.send, { backgroundColor: busy || !draft.trim() ? theme.divider : theme.jade }]}
        >
          <Icon name="send" color="#FFFFFF" size={18} />
        </PressScale>
      </View>
      <Text style={[styles.disclaimer, { color: theme.muted, paddingBottom: insets.bottom ? 0 : 6 }]}>AI can make mistakes. Check details before you apply.</Text>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 16, paddingBottom: 8 },
  iconBtn: { width: 44, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center" },
  headerTitle: { fontFamily: "SpaceGrotesk_600SemiBold", fontSize: 17, fontWeight: "600" },
  thread: { paddingHorizontal: 20, paddingVertical: 12, gap: 16 },
  intro: { alignItems: "center", paddingTop: 32, gap: 10 },
  introIcon: { width: 56, height: 56, borderRadius: 18, alignItems: "center", justifyContent: "center" },
  introTitle: { fontFamily: "SpaceGrotesk_600SemiBold", fontSize: 22, fontWeight: "600" },
  introBody: { fontSize: 14, lineHeight: 20, textAlign: "center", maxWidth: 320 },
  starters: { alignSelf: "stretch", gap: 8, marginTop: 16 },
  starter: { borderWidth: 1, borderRadius: 16, paddingHorizontal: 16, paddingVertical: 14 },
  starterText: { fontSize: 15 },
  userBubble: { alignSelf: "flex-end", maxWidth: "85%", borderRadius: 20, borderBottomRightRadius: 6, paddingHorizontal: 16, paddingVertical: 12 },
  userText: { fontSize: 15, lineHeight: 21 },
  answer: { alignSelf: "stretch" },
  thinking: { fontSize: 14 },
  error: { fontSize: 14, lineHeight: 20, marginTop: 6 },
  composer: { flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 16, paddingTop: 10, borderTopWidth: StyleSheet.hairlineWidth },
  input: { flex: 1, height: 48, borderRadius: 24, borderWidth: 1, paddingHorizontal: 18, fontSize: 16 },
  send: { width: 48, height: 48, borderRadius: 24, alignItems: "center", justifyContent: "center" },
  disclaimer: { fontSize: fontSizes.label, textAlign: "center", paddingHorizontal: 20 },
});
