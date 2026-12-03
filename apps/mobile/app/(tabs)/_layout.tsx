import { useThemeColors } from "@/lib/theme/colors";
import { Tabs } from "expo-router";
import { View } from "react-native";

function TabMark({ focused, active, idle }: { focused: boolean; active: string; idle: string }) {
  return (
    <View
      style={{
        width: focused ? 18 : 6,
        height: 4,
        borderRadius: 2,
        backgroundColor: focused ? active : idle,
        marginBottom: 2,
      }}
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
        tabBarLabelStyle: { fontSize: 11, fontWeight: "600", marginTop: 2 },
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
          tabBarAccessibilityLabel: "Profile",
          tabBarIcon: ({ focused }) => (
            <TabMark focused={focused} active={theme.jade} idle={theme.divider} />
          ),
        }}
      />
    </Tabs>
  );
}
