import { TabBar } from "@/components/nav/TabBar";
import { Tabs } from "expo-router";

const TABS = [
  { name: "index", title: "Today" },
  { name: "discover", title: "Discover" },
  { name: "applications", title: "Applied" },
  { name: "saved", title: "Saved" },
  { name: "profile", title: "Profile" },
];

export default function TabLayout() {
  return (
    <Tabs tabBar={(props) => <TabBar {...props} />} screenOptions={{ headerShown: false, animation: "none" }}>
      {TABS.map(({ name, title }) => (
        <Tabs.Screen
          key={name}
          name={name}
          options={{ title, tabBarButtonTestID: name === "index" ? "tab-today" : `tab-${name}` }}
        />
      ))}
      {/* ponytail: 5 tabs max; AI Career stays routable (Profile + Career Potential link to it). */}
      <Tabs.Screen name="career" options={{ href: null }} />
    </Tabs>
  );
}
