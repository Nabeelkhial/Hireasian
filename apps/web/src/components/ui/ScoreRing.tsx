"use client";

import { useEffect, useId, useState } from "react";

type Props = {
  score: number;
  size?: number;
  strokeWidth?: number;
  caption?: string;
};

/** SVG score ring — stroke-dashoffset sweep; respects prefers-reduced-motion. */
export function ScoreRing({
  score,
  size = 96,
  strokeWidth = 8,
  caption = "Resume score",
}: Props) {
  const clamped = Math.max(0, Math.min(100, Math.round(score)));
  const r = (size - strokeWidth) / 2;
  const c = 2 * Math.PI * r;
  const id = useId();
  const [offset, setOffset] = useState(c);
  const [display, setDisplay] = useState(0);

  useEffect(() => {
    const reduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced) {
      setOffset(c * (1 - clamped / 100));
      setDisplay(clamped);
      return;
    }
    setOffset(c);
    setDisplay(0);
    const raf = requestAnimationFrame(() => {
      setOffset(c * (1 - clamped / 100));
      setDisplay(clamped);
    });
    return () => cancelAnimationFrame(raf);
  }, [c, clamped]);

  return (
    <div
      className="relative"
      style={{ width: size, height: size }}
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={clamped}
      aria-label={caption}
    >
      <svg width={size} height={size} aria-hidden>
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="var(--color-line)"
          strokeWidth={strokeWidth}
        />
        <circle
          id={id}
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="var(--color-jade)"
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={offset}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
          style={{
            transition: "stroke-dashoffset var(--duration-scoreSweep) var(--easing-enter)",
          }}
        />
      </svg>
      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center pt-1">
        <span
          className="tabular-nums text-[length:var(--fontSize-title)] font-semibold text-[color:var(--color-ink)]"
          style={{ fontFamily: "var(--font-display)" }}
        >
          {display}
        </span>
        <span className="text-[length:var(--fontSize-label)] text-[color:var(--color-muted)]">
          {caption}
        </span>
      </div>
    </div>
  );
}
