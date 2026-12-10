import Link from "next/link";

export default function ProductPage() {
  return (
    <main className="mx-auto min-h-screen max-w-3xl px-6 py-14 md:px-12">
      <p
        className="text-sm font-semibold uppercase tracking-[0.08em] text-[color:var(--color-jade)]"
        style={{ fontFamily: "var(--font-display)" }}
      >
        OpenJobClaw
      </p>
      <h1
        className="mt-3 text-[clamp(1.75rem,4vw,2.5rem)] font-semibold tracking-[-0.02em] text-[color:var(--color-ink)]"
        style={{ fontFamily: "var(--font-display)" }}
      >
        How it works
      </h1>
      <p className="mt-4 max-w-xl text-[15px] leading-relaxed text-[color:var(--color-muted)]">
        Swipe jobs with explained fit scores, confirm your resume facts, preview every AI-tailored
        package, then submit yourself on the employer site. Applied only with your confirmation or
        a confirmation email.
      </p>
      <ol className="mt-10 space-y-6 text-[15px] leading-relaxed text-[color:var(--color-ink)]">
        <li>
          <strong>Onboard once.</strong> Upload a resume or build from a template — nothing reaches
          employers until you confirm facts.
        </li>
        <li>
          <strong>Discover matches.</strong> Every swipe has a button twin; undo syncs to the
          server.
        </li>
        <li>
          <strong>Prepare, preview, submit.</strong> AI never invents claims. You approve the
          package before the assisted browser opens.
        </li>
      </ol>
      <div className="mt-12 flex flex-wrap gap-4">
        <Link
          href="/signup"
          className="inline-flex h-14 items-center justify-center rounded-[14px] bg-[color:var(--color-jade)] px-6 text-[15px] font-semibold text-white"
        >
          Get the app
        </Link>
        <Link
          href="/"
          className="inline-flex h-14 items-center justify-center rounded-[14px] border border-[color:var(--color-line)] bg-[color:var(--color-surface)] px-6 text-[15px] font-semibold text-[color:var(--color-ink)]"
        >
          Home
        </Link>
      </div>
    </main>
  );
}
