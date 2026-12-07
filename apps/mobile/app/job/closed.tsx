import { DataState } from "@/components/ui/DataState";
import { useLocalSearchParams, useRouter } from "expo-router";

export default function JobClosedScreen() {
  const router = useRouter();
  const { title } = useLocalSearchParams<{ title?: string }>();
  return (
    <DataState
      fill
      kind="empty"
      glyph="⌀"
      title="This job is closed"
      body={`${title ?? "This role"} is no longer taking applications. Fresh matches are waiting in Discover.`}
      actionLabel="Back to Discover"
      onAction={() => router.replace("/(tabs)/discover")}
      secondaryLabel="See saved jobs"
      onSecondary={() => router.replace("/(tabs)/saved")}
    />
  );
}
