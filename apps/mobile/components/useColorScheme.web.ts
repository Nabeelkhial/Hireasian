import { useEffect, useState } from "react";

type Scheme = "light" | "dark";

function readScheme(): Scheme {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return "light";
  }
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

/**
 * Web: follow OS/browser color scheme so themed screens work in Expo web.
 * SSR/first paint stays light; client updates after mount (and on media changes).
 */
export function useColorScheme(): Scheme {
  const [scheme, setScheme] = useState<Scheme>("light");

  useEffect(() => {
    setScheme(readScheme());
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const onChange = (e: MediaQueryListEvent) => {
      setScheme(e.matches ? "dark" : "light");
    };
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  return scheme;
}
