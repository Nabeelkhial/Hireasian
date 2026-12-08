import { SPRING_SNAP } from "@/lib/motion/easing";
import { useReducedMotion } from "@/lib/motion/useReducedMotion";
import { useThemeColors } from "@/lib/theme/colors";
import { Tabs } from "expo-router";
import { useEffect } from "react";
import Animated, {
  interpolateColor,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from "react-native-reanimated";
import { fontSizes, radii } from "@/lib/theme/type";

/** Tab indicator: springs dot ↔ bar and idle ↔ jade as focus moves (interruptible). */
function TabMark({ focused, active, idle }: { focused: boolean; active: string; idle: string }) {
  const reduceMotion = useReducedMotion();
  const p = useSharedValue(focused ? 1 : 0);
  useEffect(() => {
    p.value = reduceMotion ? (focused ? 1 : 0) : withSpring(focused ? 1 : 0, SPRING_SNAP);
  }, [focused, reduceMotion, p]);
  const style = useAnimatedStyle(() => ({
    width: 6 + 12 * p.value,
    backgroundColor: interpolateColor(p.value, [0, 1], [idle, active]),
  }));
  return (
    <Animated.View
      style={[{ height: 4, borderRadius: radii.tag, marginBottom: 2 }, style]}
      accessibilityElementsHidden
    />
  );
}

export default function TabLayout() {
  const theme = useThemeColors();
  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: theme.jade,
        tabBarInactiveTintColor: theme.muted,
        tabBarLabelStyle: { fontSize: fontSizes.label, fontWeight: "600", marginTop: 2 },
        tabBarStyle: {
          backgroundColor: theme.surface,
          borderTopColor: theme.line,
          paddingTop: 4,
          minHeight: 84,
        },
        headerShown: false,
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: "Today",
          tabBarButtonTestID: "tab-today",
          tabBarAccessibilityLabel: "Today",
          tabBarIcon: ({ focused }) => (
            <TabMark focused={focused} active={theme.jade} idle={theme.divider} />
          ),
        }}
      />
      <Tabs.Screen
        name="discover"
        options={{
          title: "Discover",
          tabBarButtonTestID: "tab-discover",
          tabBarAccessibilityLabel: "Discover",
          tabBarIcon: ({ focused }) => (
            <TabMark focused={focused} active={theme.jade} idle={theme.divider} />
          ),
        }}
      />
      <Tabs.Screen
        name="applications"
        options={{
          title: "Applications",
          tabBarButtonTestID: "tab-applications",
          tabBarAccessibilityLabel: "Applications",
          tabBarIcon: ({ focused }) => (
            <TabMark focused={focused} active={theme.jade} idle={theme.divider} />
          ),
        }}
      />
      <Tabs.Screen
        name="saved"
        options={{
          title: "Saved",
          tabBarButtonTestID: "tab-saved",
          tabBarAccessibilityLabel: "Saved",
          tabBarIcon: ({ focused }) => (
            <TabMark focused={focused} active={theme.jade} idle={theme.divider} />
          ),
        }}
      />
      <Tabs.Screen
        name="career"
        options={{
          title: "AI Career",
          tabBarButtonTestID: "tab-career",
          tabBarAccessibilityLabel: "AI Career",
          tabBarIcon: ({ focused }) => (
            <TabMark focused={focused} active={theme.jade} idle={theme.divider} />
          ),
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: "Profile",
          tabBarButtonTestID: "tab-profile",
          tabBarAccessibilityLabel: "Profile",
          tabBarIcon: ({ focused }) => (
            <TabMark focused={focused} active={theme.jade} idle={theme.divider} />
          ),
        }}
      />
    </Tabs>
  );
}
