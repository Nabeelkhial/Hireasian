import { OpenUIScreen } from "@/components/openui/OpenUIScreen";
import { DataState } from "@/components/ui/DataState";
import { BUNDLED_SCREENS, type ScreenId } from "@/lib/openui/screens.generated";
import { useLocalSearchParams, useRouter } from "expo-router";

/** Any pushed server screen: /ui/screen/settings, /ui/screen/job?id=j1, /ui/screen/notifications. */
export default function ServerScreenRoute() {
  const router = useRouter();
  // The segment is [screen], not [id], so a screen's own ?id= (e.g. a job id) isn't overwritten.
  const { screen, ...params } = useLocalSearchParams<{ screen: string } & Record<string, string>>();
  if (!screen || !(screen in BUNDLED_SCREENS)) {
    return <DataState kind="info" fill title="This screen isn't available" body="Update the app to open it." actionLabel="Go back" onAction={() => router.back()} />;
  }
  return <OpenUIScreen id={screen as ScreenId} params={params} />;
}
