import { TabBar } from "@/components/nav/TabBar";
import { Tabs } from "expo-router";

const TABS = [
  { name: "index", title: "Today" },
  { name: "discover", title: "Discover" },
  { name: "applications", title: "Applied" },
  { name: "saved", title: "Saved" },
  { name: "profile", title: "Profile" },
];

/** Same tab bar and motion as the native tabs; each tab renders an OpenUI screen. */
export default function OpenUITabsLayout() {
  return (
    <Tabs tabBar={(props) => <TabBar {...props} />} screenOptions={{ headerShown: false, animation: "none" }}>
      {TABS.map(({ name, title }) => (
        <Tabs.Screen key={name} name={name} options={{ title, tabBarButtonTestID: name === "index" ? "tab-today" : `tab-${name}` }} />
      ))}
    </Tabs>
  );
}
