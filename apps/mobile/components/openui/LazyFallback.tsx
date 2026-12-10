import { useThemeColors } from "@/lib/theme/colors";
import { View } from "react-native";

/** Blank page while an OpenUI screen's code loads (local, well under a frame or two): no spinner flash. */
export function LazyFallback() {
  return <View style={{ flex: 1, backgroundColor: useThemeColors().paper }} />;
}
