import { useEffect, useRef } from "react";
import { create } from "zustand";
import type { LiveEvent, LiveType } from "./diff";

export type { LiveEvent, LiveType } from "./diff";

type LiveState = {
  connected: boolean;
  lastEventAt: string | null;
  unread: number;
};

/** The doc's `live` store: what LiveDot and badges read. LiveProvider writes it. */
export const useLiveStore = create<LiveState>(() => ({ connected: false, lastEventAt: null, unread: 0 }));

const handlers = new Map<LiveType, Set<(e: LiveEvent) => void>>();

export function emitLive(events: LiveEvent[]) {
  for (const e of events) handlers.get(e.type)?.forEach((h) => h(e));
  if (events.length) useLiveStore.setState({ lastEventAt: events[events.length - 1].at });
}

/** Subscribe a screen to one event type. Handler can change every render; the subscription doesn't. */
export function useLive(type: LiveType, handler: (e: LiveEvent) => void) {
  const ref = useRef(handler);
  ref.current = handler;
  useEffect(() => {
    const h = (e: LiveEvent) => ref.current(e);
    const set = handlers.get(type) ?? new Set();
    set.add(h);
    handlers.set(type, set);
    return () => void set.delete(h);
  }, [type]);
}
