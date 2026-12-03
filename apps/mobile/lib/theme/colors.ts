import { colors, colorsDark, type ColorToken } from "@hireasian/tokens";
import { useColorScheme } from "@/components/useColorScheme";
import { useMemo } from "react";
import type { ImageStyle, TextStyle, ViewStyle } from "react-native";

export type ThemeColors = typeof colors | typeof colorsDark;

/** Theme-aware color map — light jade/paper by default; dark when OS prefers. */
export function useThemeColors(): ThemeColors {
  const scheme = useColorScheme();
  return scheme === "dark" ? colorsDark : colors;
}

export function themeColor(
  scheme: "light" | "dark" | null | undefined,
  token: ColorToken,
): string {
  const map = scheme === "dark" ? colorsDark : colors;
  return map[token];
}

type NamedStyles<T> = { [P in keyof T]: ViewStyle | TextStyle | ImageStyle };

/**
 * Build StyleSheet-like objects from the active theme.
 * Prefer for components that need many theme-dependent colors.
 */
export function useThemedStyles<T extends NamedStyles<T>>(
  factory: (c: ThemeColors) => T,
): T {
  const theme = useThemeColors();
  return useMemo(() => factory(theme), [factory, theme]);
}

/** RN shadow matching design swipe-card elevation (light + dark). */
export function swipeCardShadow(theme: ThemeColors): ViewStyle {
  const dark = theme.paper === colorsDark.paper;
  return {
    shadowColor: dark ? "#000000" : "#14171A",
    shadowOpacity: dark ? 0.45 : 0.1,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 12 },
    elevation: 8,
  };
}

/** Welcome deck card shadow — jade-tinted on light, deep on dark. */
export function welcomeCardShadow(theme: ThemeColors): ViewStyle {
  const dark = theme.paper === colorsDark.paper;
  return {
    shadowColor: dark ? "#000000" : theme["jade-dark"],
    shadowOpacity: dark ? 0.5 : 0.35,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 18 },
    elevation: 8,
  };
}
