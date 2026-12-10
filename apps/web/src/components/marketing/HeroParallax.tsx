"use client";

import Link from "next/link";
import { ThemeToggle } from "@/components/theme/ThemeToggle";
import { useEffect, useRef, useState, type MouseEvent } from "react";

/**
 * Cursor-reactive ±6° tilt + one-shot word-mask reveal.
 * Reduced motion: static layout, no tilt.
 */
export function HeroParallax() {
  const stageRef = useRef<HTMLDivElement>(null);
  const [tilt, setTilt] = useState({ rx: 0, ry: 0 });
  const [entered, setEntered] = useState(false);
  const [reduceMotion, setReduceMotion] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReduceMotion(mq.matches);
    const onChange = () => setReduceMotion(mq.matches);
    mq.addEventListener("change", onChange);
    const t = window.setTimeout(() => setEntered(true), 40);
    return () => {
      mq.removeEventListener("change", onChange);
      window.clearTimeout(t);
    };
  }, []);

  const onMove = (e: MouseEvent<HTMLDivElement>) => {
    if (reduceMotion || !stageRef.current) return;
    const rect = stageRef.current.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width - 0.5;
    const py = (e.clientY - rect.top) / rect.height - 0.5;
    setTilt({
      rx: Math.max(-6, Math.min(6, -py * 12)),
      ry: Math.max(-6, Math.min(6, px * 12)),
    });
  };

  const onLeave = () => setTilt({ rx: 0, ry: 0 });

  const lines = ["Swipe into roles", "that fit — globally."];

  return (
    <div
      ref={stageRef}
      onMouseMove={onMove}
      onMouseLeave={onLeave}
      className="relative mx-auto flex min-h-[calc(100vh-5rem)] max-w-5xl flex-col justify-center"
      style={{
        perspective: "1200px",
      }}
    >
      <div
        style={{
          transform: reduceMotion
            ? undefined
            : `rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg)`,
          transition: reduceMotion
            ? undefined
            : "transform 180ms var(--easing-enter)",
          transformStyle: "preserve-3d",
        }}
      >
        <p
          className="text-[clamp(2.75rem,8vw,4.5rem)] font-bold tracking-[-0.03em] text-[color:var(--color-ink)]"
          style={{ fontFamily: "var(--font-display)" }}
          data-enter={entered ? "1" : "0"}
        >
          OpenJobClaw
        </p>
        <h1
          className="mt-5 max-w-xl text-[clamp(1.35rem,3vw,1.875rem)] font-semibold leading-tight tracking-[-0.02em] text-[color:var(--color-ink)]"
          style={{ fontFamily: "var(--font-display)" }}
        >
          {lines.map((line, i) => (
            <span
              key={line}
              className="block overflow-hidden"
            >
              <span
                className="block"
                style={{
                  transform: entered || reduceMotion ? "translateY(0)" : "translateY(110%)",
                  opacity: entered || reduceMotion ? 1 : 0,
                  transition: reduceMotion
                    ? undefined
                    : `transform 450ms var(--easing-enter) ${i * 40}ms, opacity 450ms var(--easing-enter) ${i * 40}ms`,
                }}
              >
                {line}
              </span>
            </span>
          ))}
        </h1>
        <p className="mt-4 max-w-md text-[15px] leading-relaxed text-[color:var(--color-muted)]">
          London, San Francisco, Singapore, Dubai, Berlin, Remote — personalized
          matches, explained scores, and applications you always approve.
        </p>
        <div className="mt-10 flex flex-wrap items-center gap-4">
          <Link
            href="/signup"
            className="inline-flex h-14 min-w-[10rem] items-center justify-center rounded-[14px] bg-[color:var(--color-jade)] px-6 text-[15px] font-semibold text-white transition hover:bg-[color:var(--color-jade-dark)] active:scale-[0.97]"
          >
            Get the app
          </Link>
          <Link
            href="/employer/login"
            className="inline-flex h-14 items-center justify-center rounded-[14px] border border-[color:var(--color-line)] bg-[color:var(--color-surface)] px-6 text-[15px] font-semibold text-[color:var(--color-ink)] transition hover:-translate-y-0.5"
          >
            For employers
          </Link>
          <Link
            href="/product"
            className="inline-flex h-14 items-center justify-center rounded-[14px] border border-[color:var(--color-line)] bg-[color:var(--color-surface)] px-6 text-[15px] font-semibold text-[color:var(--color-ink)]"
          >
            How it works
          </Link>
        </div>
      </div>
      <div className="mt-12 flex flex-wrap items-center gap-4 text-sm text-[color:var(--color-muted)]">
        <ThemeToggle />
        <Link href="/privacy" className="underline-offset-2 hover:underline">
          Privacy
        </Link>
        <Link href="/terms" className="underline-offset-2 hover:underline">
          Terms
        </Link>
      </div>
    </div>
  );
}
