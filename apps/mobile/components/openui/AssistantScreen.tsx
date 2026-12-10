/**
 * Lazy entry for the assistant. expo-router bundles every route up front, so a static import would
 * run zod and @openuidev at app start; import() defers them until the assistant first opens.
 */
import { lazy, Suspense, type ComponentProps } from "react";
import type { AssistantScreen as Screen } from "./AssistantScreenView";
import { LazyFallback } from "./LazyFallback";

export type { Surface } from "./AssistantScreenView";

const View = lazy(() => import("./AssistantScreenView").then((m) => ({ default: m.AssistantScreen })));

export function AssistantScreen(props: ComponentProps<typeof Screen>) {
  return (
    <Suspense fallback={<LazyFallback />}>
      <View {...props} />
    </Suspense>
  );
}
