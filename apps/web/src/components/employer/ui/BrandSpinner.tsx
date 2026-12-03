"use client";

import { useEffect, useState } from "react";

/** Jade brand ring — fast spin for perceived performance. Honors reduced motion. */
export function BrandSpinner({ size = 40 }: { size?: number }) {
  const [reduce, setReduce] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReduce(mq.matches);
    const onChange = () => setReduce(mq.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  return (
    <span
      aria-hidden
      className={reduce ? undefined : "ha-spin"}
      style={{
        display: "inline-block",
        width: size,
        height: size,
        borderRadius: "999px",
        border: "2.5px solid var(--color-line)",
        borderTopColor: "var(--color-jade)",
        borderRightColor: "var(--color-jade-bright, var(--color-jade))",
      }}
    />
  );
}
