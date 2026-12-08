import { DiffText } from "@/components/job/DiffText";
import { hapticLight } from "@/lib/haptics";
import type { TailorSuggestion } from "@/lib/jobs/resumeTailoring";
import { useThemeColors, type ThemeColors } from "@/lib/theme/colors";
import { space } from "@hireasian/tokens";
import { useMemo, useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { fontSizes, radii } from "@/lib/theme/type";

type Decision = "accept" | "reject" | "edit";

type Props = {
  suggestion: TailorSuggestion;
  busy?: boolean;
  onDecide: (decision: Decision, edited?: string) => void;
  /** Hide (mute) / restore — display-only, never changes the resume. */
  onMute?: () => void;
  onUnmute?: () => void;
};

export function SuggestionCard({ suggestion, busy = false, onDecide, onMute, onUnmute }: Props) {
  const theme = useThemeColors();
  const styles = useMemo(() => makeStyles(theme), [theme]);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(suggestion.proposed_text || suggestion.original_text || "");
  const decided = Boolean(suggestion.status && suggestion.status !== "pending");
  const needsInput = Boolean(suggestion.requires_input);
  const showInput = !decided && (editing || needsInput);
  const title = suggestion.title || "Suggestion";
  const draftEmpty = draft.trim().length === 0;
  const canSave = !(showInput && draftEmpty);
  const acceptLabel = showInput ? (canSave ? "Save edit" : "Add your text to save") : "Accept";

  return (
    <View style={styles.panel}>
      <View style={styles.titleRow}>
        <Text style={styles.title}>{title}</Text>
        {suggestion.muted ? <Text style={styles.chip}>Hidden</Text> : null}
      </View>
      {suggestion.why ? <Text style={styles.muted}>{suggestion.why}</Text> : null}

      {needsInput && !decided ? (
        <>
          <Text style={styles.label}>Current</Text>
          <Text style={styles.body}>
            {suggestion.original_text?.trim() ? suggestion.original_text : "(empty)"}
          </Text>
          <Text style={styles.prompt}>
            {suggestion.input_prompt || "Write your own text from real experience."}
          </Text>
        </>
      ) : (
        <>
          <Text style={styles.label}>Changes</Text>
          <DiffText
            tokens={decided && suggestion.final_diff_tokens?.length ? suggestion.final_diff_tokens : suggestion.diff_tokens}
            original={suggestion.original_text}
            proposed={decided ? suggestion.final_text ?? suggestion.proposed_text : suggestion.proposed_text}
          />
        </>
      )}

      {decided ? (
        <Text style={styles.decision}>
          Your decision: {suggestion.candidate_decision || suggestion.status}
        </Text>
      ) : (
        <>
          {showInput ? (
            <TextInput
              accessibilityLabel={`Edit text for ${title}`}
              value={draft}
              onChangeText={setDraft}
              multiline
              style={styles.input}
              placeholder={suggestion.input_prompt || "Your revised text"}
              placeholderTextColor={theme.muted}
            />
          ) : null}
          <View style={styles.row}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`${showInput ? "Save edit for" : "Accept"} ${title}`}
              accessibilityState={{ disabled: busy || !canSave }}
              disabled={busy || !canSave}
              onPress={() => {
                hapticLight();
                if (showInput) onDecide("edit", draft.trim());
                else onDecide("accept");
              }}
              style={[styles.btn, styles.accept, (busy || !canSave) && styles.btnOff]}
            >
              {busy ? (
                <ActivityIndicator color={theme.jade} />
              ) : (
                <Text style={[styles.acceptText, !canSave && styles.offText]}>{acceptLabel}</Text>
              )}
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Reject ${title}`}
              disabled={busy}
              onPress={() => onDecide("reject")}
              style={[styles.btn, styles.neutral]}
            >
              <Text style={styles.neutralText}>Reject</Text>
            </Pressable>
          </View>
          <View style={styles.row}>
            {!showInput ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Edit ${title} before accepting`}
                disabled={busy}
                onPress={() => {
                  setDraft(suggestion.proposed_text || suggestion.original_text || "");
                  setEditing(true);
                }}
                style={[styles.btn, styles.neutral]}
              >
                <Text style={styles.neutralText}>Edit</Text>
              </Pressable>
            ) : editing ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Cancel editing"
                disabled={busy}
                onPress={() => setEditing(false)}
                style={[styles.btn, styles.neutral]}
              >
                <Text style={styles.neutralText}>Cancel edit</Text>
              </Pressable>
            ) : null}
            {suggestion.muted && onUnmute ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Show ${title} again`}
                disabled={busy}
                onPress={onUnmute}
                style={[styles.btn, styles.neutral]}
              >
                <Text style={styles.neutralText}>Show again</Text>
              </Pressable>
            ) : onMute ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Hide ${title} — does not change your resume`}
                disabled={busy}
                onPress={onMute}
                style={[styles.btn, styles.neutral]}
              >
                <Text style={styles.neutralText}>Mute</Text>
              </Pressable>
            ) : null}
          </View>
        </>
      )}
    </View>
  );
}

const makeStyles = (c: ThemeColors) =>
  StyleSheet.create({
    panel: {
      backgroundColor: c.surface,
      borderRadius: radii.card,
      borderWidth: 1,
      borderColor: c.line,
      padding: parseInt(space.card, 10),
      gap: 8,
      flexShrink: 0,
    },
    titleRow: { flexDirection: "row", alignItems: "center", gap: 8 },
    title: { flex: 1, fontSize: fontSizes.body, fontWeight: "600", color: c.ink },
    chip: {
      fontSize: fontSizes.label,
      fontWeight: "600",
      color: c["on-tint-amber"],
      backgroundColor: c["tint-amber"],
      paddingHorizontal: 8,
      paddingVertical: 2,
      borderRadius: radii.tag,
      overflow: "hidden",
    },
    muted: { fontSize: fontSizes.small, lineHeight: 18, color: c.muted },
    label: { fontSize: fontSizes.label, fontWeight: "600", color: c.muted, marginTop: 4 },
    body: { fontSize: fontSizes.body, lineHeight: 20, color: c.ink },
    prompt: { fontSize: fontSizes.small, lineHeight: 18, color: c.jade },
    decision: { fontSize: fontSizes.small, color: c.jade },
    input: {
      minHeight: 88,
      borderWidth: 1,
      borderColor: c.line,
      borderRadius: radii.button,
      padding: 12,
      fontSize: fontSizes.body,
      color: c.ink,
      backgroundColor: c.paper,
      textAlignVertical: "top",
    },
    row: { flexDirection: "row", gap: 8 },
    btn: {
      flex: 1,
      minHeight: 44,
      borderRadius: radii.button,
      alignItems: "center",
      justifyContent: "center",
      borderWidth: 1,
      paddingHorizontal: 8,
    },
    accept: { borderColor: c.jade, backgroundColor: c["tint-green"] },
    btnOff: { borderColor: c.line, backgroundColor: c.line },
    acceptText: { color: c["on-tint-green"], fontWeight: "600", fontSize: fontSizes.body },
    offText: { color: c.muted },
    neutral: { borderColor: c.line, backgroundColor: c.paper },
    neutralText: { color: c.ink, fontWeight: "500", fontSize: fontSizes.body },
  });
