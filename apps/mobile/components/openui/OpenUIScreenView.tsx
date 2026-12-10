/**
 * Renders a server-driven screen written in OpenUI Lang.
 *
 * Source: GET /api/v1/ui/screens/{id} (so layouts ship without an app release), falling back
 * to the copy bundled at build time when offline or when the API is older than the app.
 * Data comes from lib/openui/tools (Query/Mutation); actions are handled here.
 */
import { TodaySkeleton } from "@/components/ui/Skeleton";
import { DataState } from "@/components/ui/DataState";
import { apiGet, apiPatch, apiPost } from "@/lib/api";
import { library } from "@/lib/openui/library";
import { BUNDLED_SCREENS, type ScreenId } from "@/lib/openui/screens.generated";
import { toolProvider } from "@/lib/openui/tools";
import { useThemeColors } from "@/lib/theme/colors";
import { Renderer, type ActionEvent, type OpenUIError } from "@openuidev/react-lang";
import * as Haptics from "expo-haptics";
import { useRouter, type Href } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { Linking, View } from "react-native";

const cache = new Map<string, string>();
const SAFE_PARAM = /^[A-Za-z0-9_-]{1,64}$/;

/** {{name}} placeholders take only safe ids; anything else becomes "" so a param can't inject code. */
function fill(source: string, params: Record<string, string | undefined>): string {
  return source.replace(/\{\{(\w+)\}\}/g, (_, key: string) => {
    const v = params[key];
    return v && SAFE_PARAM.test(v) ? v : "";
  });
}

/** Only in-app routes; the server or a model can't send the user to an arbitrary scheme. */
function isAppRoute(href: unknown): href is string {
  return typeof href === "string" && href.startsWith("/") && !href.startsWith("//");
}

export function OpenUIScreen({ id, params = {} }: { id: ScreenId; params?: Record<string, string | undefined> }) {
  const router = useRouter();
  const theme = useThemeColors();
  const [source, setSource] = useState<string | null>(cache.get(id) ?? null);
  const [fatal, setFatal] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let alive = true;
    setFatal(null);
    apiGet<{ data: { id: string; source: string } }>(`/api/v1/ui/screens/${id}`)
      .then((r) => {
        if (!alive || !r.data?.source) return;
        cache.set(id, r.data.source);
        setSource(r.data.source);
      })
      .catch(() => {
        // Offline or older API: the bundled copy is always valid for this build.
        if (alive && !cache.get(id)) setSource(BUNDLED_SCREENS[id]);
      });
    return () => {
      alive = false;
    };
  }, [id, attempt]);

  const onAction = useCallback(
    async (event: ActionEvent) => {
      const p = (event.params ?? {}) as Record<string, unknown>;
      switch (event.type) {
        case "Navigate":
          if (isAppRoute(p.href)) router.push(p.href as Href);
          return;
        case "SaveJob":
          if (typeof p.jobId !== "string") return;
          try {
            await apiPost("/api/v1/swipes", { job_id: p.jobId, decision: "interested" });
            void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
          } catch {
            void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => undefined);
          }
          return;
        case "AskAssistant":
          router.push({
            pathname: "/ui/assistant",
            params: { q: String(p.question ?? ""), surface: String(p.surface ?? "career"), id: String(p.id ?? "") },
          });
          return;
        case "SetSetting": {
          const revert = typeof p.revert === "function" ? (p.revert as () => void) : () => undefined;
          try {
            if (p.key === "discoverable") {
              await apiPatch("/api/v1/employer/candidate/privacy", { discoverable_to_employers: Boolean(p.value) });
            } else {
              revert();
            }
          } catch {
            revert();
          }
          return;
        }
        case "open_url":
          if (typeof p.url === "string" && p.url.startsWith("https://")) void Linking.openURL(p.url);
          return;
        default:
          return;
      }
    },
    [router],
  );

  const onError = useCallback((errors: OpenUIError[]) => {
    const real = errors.filter((e) => e.severity !== "warning");
    if (!real.length) return;
    // A failed data tool keeps the last good data (or defaults); only a broken program is fatal.
    if (real.some((e) => e.source === "parser" && (e.code === "parse-failed" || e.code === "no-root"))) {
      setFatal("This screen couldn't load.");
    }
    if (__DEV__) console.warn("[openui]", id, real.map((e) => `${e.code}: ${e.message}`).join("\n"));
  }, [id]);

  if (fatal) {
    return (
      <View style={{ flex: 1, backgroundColor: theme.paper }}>
        <DataState
          kind="error"
          fill
          title={fatal}
          body="Check your connection and try again."
          onAction={() => {
            cache.delete(id);
            setSource(null);
            setAttempt((n) => n + 1);
          }}
        />
      </View>
    );
  }

  if (!source) {
    return (
      <View style={{ flex: 1, backgroundColor: theme.paper }}>
        <TodaySkeleton />
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: theme.paper }}>
      <Renderer
        library={library}
        response={fill(source, params)}
        isStreaming={false}
        toolProvider={toolProvider}
        onAction={(e) => void onAction(e as ActionEvent)}
        onError={onError}
      />
    </View>
  );
}
