import { DataState } from "@/components/ui/DataState";
import { useLocalSearchParams, useRouter } from "expo-router";

export default function AiFailedScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id?: string }>();
  return (
    <DataState
      fill
      kind="error"
      glyph="↻"
      title="AI couldn’t tailor this"
      body="No application credit was used. Try again, or continue with your original resume wording."
      actionLabel="Try again"
      onAction={() => (id ? router.replace({ pathname: "/apply/[id]", params: { id } }) : router.back())}
      secondaryLabel="Use original / go back"
      onSecondary={() => router.replace("/(tabs)/discover")}
    />
  );
}
