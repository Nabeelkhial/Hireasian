import { useReducedMotion } from "@/lib/motion/useReducedMotion";
import { useThemeColors } from "@/lib/theme/colors";
import { useToast } from "@/stores/toast";
import { useEffect } from "react";
import { AccessibilityInfo, Pressable, StyleSheet, Text } from "react-native";
import Animated, { Easing, FadeInDown, FadeOutDown } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Icon } from "./Icon";

const EASE_OUT = Easing.bezier(0.23, 1, 0.32, 1);
const TAB_BAR = 64 + 16;

/** C5: the one toast host, mounted once in app/_layout. Call toast() from stores/toast anywhere. */
export function ToastHost() {
  const t = useToast((s) => s.current);
  const { hide, pause, resume } = useToast.getState();
  const theme = useThemeColors();
  const insets = useSafeAreaInsets();
  const reduceMotion = useReducedMotion();

  useEffect(() => {
    if (t) AccessibilityInfo.announceForAccessibility(t.message);
  }, [t]);

  if (!t) return null;
  const accent = t.kind === "error" ? theme.danger : theme["jade-bright"];
  return (
    <Animated.View
      key={t.id}
      entering={reduceMotion ? undefined : FadeInDown.duration(300).easing(EASE_OUT)}
      exiting={reduceMotion ? undefined : FadeOutDown.duration(240)}
      style={[styles.toast, { backgroundColor: theme.ink, bottom: insets.bottom + 16 + (t.aboveTabBar ? TAB_BAR : 0) }]}
      accessibilityRole="alert"
    >
      {/* Pressing holds the toast open long enough to read. */}
      <Pressable style={styles.body} onPressIn={pause} onPressOut={resume} accessible={false}>
        {t.kind !== "info" ? <Icon name={t.kind === "success" ? "check" : "alert"} size={18} color={accent} /> : null}
        <Text style={[styles.text, { color: theme.paper }]} numberOfLines={2}>
          {t.message}
        </Text>
      </Pressable>
      {t.action ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t.action.label}
          hitSlop={8}
          style={styles.action}
          onPress={() => {
            hide(t.id);
            t.action?.onPress();
          }}
        >
          <Text style={[styles.actionText, { color: accent }]}>{t.action.label}</Text>
        </Pressable>
      ) : null}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  toast: {
    position: "absolute",
    left: 16,
    right: 16,
    minHeight: 56,
    borderRadius: 16,
    flexDirection: "row",
    alignItems: "center",
    paddingLeft: 16,
    paddingRight: 6,
    shadowColor: "#14171A",
    shadowOpacity: 0.18,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: 8 },
    elevation: 10,
  },
  body: { flex: 1, flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 12 },
  text: { flex: 1, fontSize: 15, lineHeight: 20, fontFamily: "Inter_500Medium" },
  action: { minWidth: 44, minHeight: 44, paddingHorizontal: 12, alignItems: "center", justifyContent: "center" },
  actionText: { fontSize: 15, fontFamily: "Inter_600SemiBold", fontWeight: "600" },
});
