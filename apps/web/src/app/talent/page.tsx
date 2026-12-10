import Link from "next/link";

export default function TalentPage() {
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
        Built for global talent
      </h1>
      <p className="mt-4 max-w-xl text-[15px] leading-relaxed text-[color:var(--color-muted)]">
        Matches use skills, experience, and preferences you confirm — never name, photo, age,
        gender, ethnicity, religion, or nationality in ranking. London to Singapore to Remote.
      </p>
      <Link
        href="/signup"
        className="mt-10 inline-flex h-14 items-center justify-center rounded-[14px] bg-[color:var(--color-jade)] px-6 text-[15px] font-semibold text-white"
      >
        Get the app
      </Link>
    </main>
  );
}
