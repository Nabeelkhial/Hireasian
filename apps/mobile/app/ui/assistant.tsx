import { AssistantScreen, type Surface } from "@/components/openui/AssistantScreen";
import { useLocalSearchParams } from "expo-router";

const SURFACES: Surface[] = ["career", "job_fit", "resume", "interview"];

/** /ui/assistant?surface=job_fit&id=j1&q=Why%20this%20fit: AI answers rendered as native UI. */
export default function AssistantRoute() {
  const { q, surface, id } = useLocalSearchParams<{ q?: string; surface?: string; id?: string }>();
  const s = SURFACES.includes(surface as Surface) ? (surface as Surface) : "career";
  return <AssistantScreen surface={s} initial={q || undefined} contextId={id || undefined} />;
}
