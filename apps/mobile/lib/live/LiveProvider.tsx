import { apiGet } from "@/lib/api";
import { useSessionGate } from "@/lib/session/hydration";
import { useEffect, useRef } from "react";
import { AppState } from "react-native";
import { diffSnapshots, type Snapshot } from "./diff";
import { emitLive, useLiveStore } from "./useLive";

// ponytail: polling, not SSE. RN fetch can't stream and the API has no per-user event feed yet
// (outbox rows carry no candidate id). Upgrade: GET /api/v1/stream reading a candidate-scoped
// outbox, then swap poll() for an EventSource; screens keep using useLive() unchanged.
const EVERY_MS = 30_000;
const RETRY_MS = 10_000; // offline: re-check fast so the dot turns green soon after reconnecting

async function poll(): Promise<Snapshot> {
  const [apps, unread, saved] = await Promise.all([
    apiGet<{ data: { id: string; status: string }[] }>("/api/v1/applications"),
    apiGet<{ data: { unread_count: number } }>("/api/v1/notifications/unread-count"),
    apiGet<{ data: unknown[] }>("/api/v1/saved"),
  ]);
  return {
    apps: Object.fromEntries(apps.data.map((a) => [a.id, a.status])),
    unread: unread.data.unread_count,
    saved: saved.data.length,
  };
}

/** Mounted once in app/_layout. Polls while signed in and foregrounded; diffs polls into live events. */
export function LiveProvider() {
  const gate = useSessionGate();
  const signedIn = gate.phase === "ready";
  const last = useRef<Snapshot | null>(null);

  useEffect(() => {
    if (!signedIn) {
      last.current = null;
      useLiveStore.setState({ connected: false, unread: 0 });
      return;
    }
    let timer: ReturnType<typeof setTimeout> | null = null;
    let stopped = false;
    let busy = false;
    const tick = async () => {
      if (timer) clearTimeout(timer);
      if (busy) return; // foreground mid-poll: the running poll re-arms the timer
      busy = true;
      let ok = true;
      try {
        const next = await poll();
        if (stopped) return;
        const events = diffSnapshots(last.current, next);
        last.current = next;
        useLiveStore.setState({ connected: true, unread: next.unread });
        emitLive(events);
      } catch {
        ok = false;
        if (!stopped) useLiveStore.setState({ connected: false });
      }
      busy = false;
      if (!stopped && AppState.currentState === "active") timer = setTimeout(tick, ok ? EVERY_MS : RETRY_MS);
    };
    void tick();
    // Background pauses the loop; foreground catches up at once (diff replays what changed meanwhile).
    const sub = AppState.addEventListener("change", (s) => {
      if (s === "active") void tick();
      else if (timer) clearTimeout(timer);
    });
    return () => {
      stopped = true;
      if (timer) clearTimeout(timer);
      sub.remove();
    };
  }, [signedIn]);

  return null;
}
