import { create } from "zustand";

export type ToastKind = "info" | "success" | "error";
export type Toast = {
  id: number;
  message: string;
  kind: ToastKind;
  action?: { label: string; onPress: () => void };
  /** Lift above the floating tab bar on tab screens. */
  aboveTabBar?: boolean;
};

type State = {
  current: Toast | null;
  show: (t: Omit<Toast, "id">) => void;
  hide: (id?: number) => void;
  pause: () => void;
  resume: () => void;
};

// C5: max one visible; a new toast replaces the old one. 5s, or 8s when it has an action.
// ponytail: replace-not-queue; a real queue only if two toasts ever need to be read back to back.
let timer: ReturnType<typeof setTimeout> | null = null;
let seq = 0;
const clear = () => {
  if (timer) clearTimeout(timer);
  timer = null;
};
const ms = (t: Toast) => (t.action ? 8000 : 5000);

export const useToast = create<State>((set, get) => {
  const arm = (t: Toast) => {
    clear();
    timer = setTimeout(() => get().hide(t.id), ms(t));
  };
  return {
    current: null,
    show: (t) => {
      const next = { ...t, id: ++seq };
      set({ current: next });
      arm(next);
    },
    hide: (id) => {
      if (id !== undefined && get().current?.id !== id) return;
      clear();
      set({ current: null });
    },
    pause: clear,
    resume: () => {
      const c = get().current;
      if (c) arm(c);
    },
  };
});

export const toast = (message: string, opts: Partial<Omit<Toast, "id" | "message">> = {}) =>
  useToast.getState().show({ message, kind: opts.kind ?? "info", ...opts });
