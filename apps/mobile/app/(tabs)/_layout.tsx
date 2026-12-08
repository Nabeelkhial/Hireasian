import { useThemeColors } from "@/lib/theme/colors";
import { fontSizes } from "@/lib/theme/type";
import { SymbolView, type SFSymbol } from "expo-symbols";
import * as Haptics from "expo-haptics";
import { Tabs } from "expo-router";
import { Platform } from "react-native";

type Icon = { ios: SFSymbol; android: string; iosOn: SFSymbol };

// Tab switches are the most frequent action in the app: no motion, icon fill + tint is the state change.
const TABS: { name: string; title: string; icon: Icon }[] = [
  { name: "index", title: "Today", icon: { ios: "sun.max", iosOn: "sun.max.fill", android: "wb_sunny" } },
  { name: "discover", title: "Discover", icon: { ios: "rectangle.stack", iosOn: "rectangle.stack.fill", android: "style" } },
  { name: "applications", title: "Applied", icon: { ios: "paperplane", iosOn: "paperplane.fill", android: "send" } },
  { name: "saved", title: "Saved", icon: { ios: "bookmark", iosOn: "bookmark.fill", android: "bookmark" } },
  { name: "profile", title: "Profile", icon: { ios: "person.crop.circle", iosOn: "person.crop.circle.fill", android: "account_circle" } },
];

export default function TabLayout() {
  const theme = useThemeColors();
  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: theme.jade,
        tabBarInactiveTintColor: theme.muted,
        tabBarLabelStyle: { fontSize: fontSizes.label, fontWeight: "600" },
        tabBarStyle: { backgroundColor: theme.surface, borderTopColor: theme.line },
        headerShown: false,
        animation: "none",
      }}
      screenListeners={{
        tabPress: () => {
          if (Platform.OS !== "web") void Haptics.selectionAsync();
        },
      }}
    >
      {TABS.map(({ name, title, icon }) => (
        <Tabs.Screen
          key={name}
          name={name}
          options={{
            title,
            tabBarButtonTestID: name === "index" ? "tab-today" : `tab-${name}`,
            tabBarAccessibilityLabel: title,
            tabBarIcon: ({ focused, color }) => (
              <SymbolView
                name={{ ios: focused ? icon.iosOn : icon.ios, android: icon.android as never }}
                tintColor={color}
                size={24}
                type="monochrome"
              />
            ),
          }}
        />
      ))}
      {/* ponytail: 5 tabs max; AI Career stays routable (Profile + Career Potential link to it). */}
      <Tabs.Screen name="career" options={{ href: null }} />
    </Tabs>
  );
}
