import { Stack } from "expo-router";

/** OpenUI app shell: server-driven tabs plus pushed server screens and the AI assistant. */
export default function OpenUILayout() {
  return <Stack screenOptions={{ headerShown: false }} />;
}
