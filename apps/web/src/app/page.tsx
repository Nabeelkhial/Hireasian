import Link from "next/link";

export default function HomePage() {
  return (
    <main className="relative min-h-screen overflow-hidden px-6 py-10 md:px-12 md:py-14">
      <div className="mx-auto flex min-h-[calc(100vh-5rem)] max-w-5xl flex-col justify-center">
        <p
          className="text-[clamp(2.75rem,8vw,4.5rem)] font-bold tracking-[-0.03em] text-[color:var(--color-ink)]"
          style={{ fontFamily: "var(--font-display)" }}
        >
          HireAsian
        </p>
        <h1
          className="mt-5 max-w-xl text-[clamp(1.35rem,3vw,1.875rem)] font-semibold leading-tight tracking-[-0.02em] text-[color:var(--color-ink)]"
          style={{ fontFamily: "var(--font-display)" }}
        >
          Swipe into roles that fit.
        </h1>
        <p className="mt-4 max-w-md text-[15px] leading-relaxed text-[color:var(--color-muted)]">
          Personalized matches, explained scores, and AI that helps you apply —
          with you always in control.
        </p>
        <div className="mt-10 flex flex-wrap items-center gap-4">
          <Link
            href="/signup"
            className="inline-flex h-14 min-w-[10rem] items-center justify-center rounded-[14px] bg-[color:var(--color-jade)] px-6 text-[15px] font-semibold text-white transition hover:bg-[color:var(--color-jade-dark)]"
          >
            Get the app
          </Link>
          <Link
            href="/product"
            className="inline-flex h-14 items-center justify-center rounded-[14px] border border-[color:var(--color-line)] bg-[color:var(--color-surface)] px-6 text-[15px] font-semibold text-[color:var(--color-ink)]"
          >
            How it works
          </Link>
        </div>
      </div>
    </main>
  );
}
