/** Lazy entry for server-driven screens: same reason as AssistantScreen.tsx (keeps OpenUI off app start). */
import { lazy, Suspense, type ComponentProps } from "react";
import { LazyFallback } from "./LazyFallback";
import type { OpenUIScreen as Screen } from "./OpenUIScreenView";

const View = lazy(() => import("./OpenUIScreenView").then((m) => ({ default: m.OpenUIScreen })));

export function OpenUIScreen(props: ComponentProps<typeof Screen>) {
  return (
    <Suspense fallback={<LazyFallback />}>
      <View {...props} />
    </Suspense>
  );
}
