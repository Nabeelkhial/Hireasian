import Link from "next/link";

export default function LoginPage() {
  return (
    <main className="mx-auto flex min-h-screen max-w-lg flex-col justify-center px-6 py-14 md:px-12">
      <p
        className="text-[clamp(2rem,6vw,2.75rem)] font-bold tracking-[-0.03em] text-[color:var(--color-ink)]"
        style={{ fontFamily: "var(--font-display)" }}
      >
        OpenJobClaw
      </p>
      <h1
        className="mt-4 text-xl font-semibold text-[color:var(--color-ink)]"
        style={{ fontFamily: "var(--font-display)" }}
      >
        Sign in
      </h1>
      <p className="mt-3 text-[15px] leading-relaxed text-[color:var(--color-muted)]">
        Candidates use the Expo mobile app. Employers sign in on the web recruiter portal.
      </p>
      <div className="mt-8 flex flex-col gap-3">
        <Link
          href="/employer/login"
          className="inline-flex h-14 items-center justify-center rounded-[14px] bg-[color:var(--color-jade)] px-6 text-[15px] font-semibold text-white"
        >
          Employer sign in
        </Link>
        <Link
          href="/"
          className="inline-flex h-14 items-center justify-center rounded-[14px] border border-[color:var(--color-line)] bg-[color:var(--color-surface)] px-6 text-[15px] font-semibold text-[color:var(--color-ink)]"
        >
          Back home
        </Link>
      </div>
    </main>
  );
}
