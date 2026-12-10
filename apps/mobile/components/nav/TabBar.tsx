import { PressScale } from "@/components/motion/PressScale";
import * as Haptics from "expo-haptics";
import { useReducedMotion } from "@/lib/motion/useReducedMotion";
import { useThemeColors } from "@/lib/theme/colors";
import { fontSizes } from "@/lib/theme/type";
import type { BottomTabBarProps } from "expo-router/tabs";
import { useEffect, useState } from "react";
import { Platform, StyleSheet, Text, View } from "react-native";
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";
import Svg, { Circle, Path, Rect } from "react-native-svg";

type IconName = "index" | "discover" | "applications" | "saved" | "profile";

/** Outline + filled pairs on a 24 grid. SVG, so they render the same on iOS, Android and web. */
function TabIcon({ name, filled, color }: { name: IconName; filled: boolean; color: string }) {
  const fill = filled ? color : "none";
  const p = { stroke: color, strokeWidth: 1.9, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  return (
    <Svg width={24} height={24} viewBox="0 0 24 24" {...SVG_HIDDEN}>
      {name === "index" && (
        <>
          <Circle cx={12} cy={12} r={4.2} fill={fill} {...p} />
          <Path d="M12 2.5v2M12 19.5v2M4.6 4.6 6 6M18 18l1.4 1.4M2.5 12h2M19.5 12h2M4.6 19.4 6 18M18 6l1.4-1.4" {...p} />
        </>
      )}
      {name === "discover" && (
        <>
          <Path d="M8 3.5h10a2 2 0 0 1 2 2V16" fill="none" {...p} />
          <Rect x={4} y={7} width={13} height={14} rx={2.5} fill={fill} {...p} />
        </>
      )}
      {name === "applications" && <Path d="M21.5 2.5 14.5 21l-3.6-8-8.4-3.4z" fill={fill} {...p} />}
      {name === "saved" && <Path d="M6.5 3.5h11v17.5L12 17l-5.5 4z" fill={fill} {...p} />}
      {name === "profile" && (
        <>
          <Circle cx={12} cy={8} r={4} fill={fill} {...p} />
          <Path d="M4 21a8 8 0 0 1 16 0z" fill={fill} {...p} />
        </>
      )}
    </Svg>
  );
}

const PAD = 6;
const BAR = "#14171A";
const ACTIVE = "#FFFFFF";
const IDLE = "#8A929B";
const EASE_IN_OUT = Easing.bezier(0.77, 0, 0.175, 1);

/**
 * Floating dark tab bar (Emil, animate-expo). Tab switches are 100+/day, so screens don't
 * slide (layout sets animation: "none") and the buttons don't change size. The one motion is
 * the jade pill: absolutely positioned and childless, measured once, moved with translateX
 * over 250ms ease-in-out. Press: 0.97 scale in 120ms. Haptic fires on press, not on landing.
 * Reduced motion: the pill jumps.
 */
// Native-only a11y props; react-native-svg forwards them to the DOM on web.
const SVG_HIDDEN = Platform.OS === "web" ? {} : { accessibilityElementsHidden: true, importantForAccessibility: "no" as const };

export function TabBar({ state, descriptors, emitter, navigateToTab, insets }: BottomTabBarProps) {
  const theme = useThemeColors();
  const reduceMotion = useReducedMotion();
  const routes = state.routes.filter((r) => !(descriptors[r.key]?.options as { hidden?: boolean })?.hidden);
  const activeKey = state.routes[state.index]?.key;
  const index = Math.max(0, routes.findIndex((r) => r.key === activeKey));
  const [width, setWidth] = useState(0);
  const segW = width > 0 ? (width - PAD * 2) / routes.length : 0;
  const x = useSharedValue(0);

  useEffect(() => {
    const target = index * segW;
    x.set(reduceMotion || segW === 0 ? target : withTiming(target, { duration: 250, easing: EASE_IN_OUT }));
  }, [index, segW, reduceMotion, x]);

  const pill = useAnimatedStyle(() => ({ transform: [{ translateX: x.get() }] }));

  return (
    <View style={[styles.wrap, { paddingBottom: Math.max(insets.bottom, 12), backgroundColor: theme.paper }]}>
      <View accessibilityRole="tablist" style={styles.bar} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
        {segW > 0 ? <Animated.View pointerEvents="none" style={[styles.pill, { width: segW }, pill]} /> : null}
        {routes.map((route) => {
          const options = descriptors[route.key]?.options ?? {};
          const focused = route.key === activeKey;
          const label = typeof options.title === "string" ? options.title : route.name;
          const color = focused ? ACTIVE : IDLE;
          return (
            <PressScale
              key={route.key}
              accessibilityRole="tab"
              accessibilityState={{ selected: focused }}
              accessibilityLabel={label}
              testID={options.tabBarButtonTestID}
              hitSlop={0}
              onPress={() => {
                const event = emitter.emit({ type: "tabPress", target: route.key, canPreventDefault: true });
                if (!focused && !event.defaultPrevented) navigateToTab(route.key);
              }}
              onPressIn={() => {
                if (!focused) void Haptics.selectionAsync().catch(() => undefined);
              }}
              onLongPress={() => emitter.emit({ type: "tabLongPress", target: route.key })}
              pressableStyle={styles.cell}
              style={styles.item}
            >
              <TabIcon name={route.name as IconName} filled={focused} color={color} />
              <Text numberOfLines={1} maxFontSizeMultiplier={1.2} style={[styles.label, { color }]}>
                {label}
              </Text>
            </PressScale>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { paddingHorizontal: 16, paddingTop: 8 },
  bar: {
    flexDirection: "row",
    height: 64,
    borderRadius: 32,
    padding: PAD,
    backgroundColor: BAR,
    shadowColor: "#000",
    shadowOpacity: 0.18,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: 8 },
    elevation: 10,
  },
  pill: { position: "absolute", top: PAD, bottom: PAD, left: PAD, borderRadius: 26, backgroundColor: "#0F7A5C" },
  cell: { flex: 1 },
  item: { flex: 1, alignItems: "center", justifyContent: "center", gap: 3 },
  // Fixed 64pt bar: capped like iOS tab bars; body text elsewhere scales fully.
  label: { fontFamily: "Inter_600SemiBold", fontSize: fontSizes.label, fontWeight: "600" },
});
