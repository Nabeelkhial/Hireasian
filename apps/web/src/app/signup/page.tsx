import Link from "next/link";

export default function SignupPage() {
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
        Get the candidate app
      </h1>
      <p className="mt-3 text-[15px] leading-relaxed text-[color:var(--color-muted)]">
        Open the Expo mobile app for onboarding, Discover, and assisted apply. Employers can
        register on the web recruiter portal.
      </p>
      <div className="mt-8 flex flex-col gap-3">
        <Link
          href="/employer/register"
          className="inline-flex h-14 items-center justify-center rounded-[14px] bg-[color:var(--color-ink)] px-6 text-[15px] font-semibold text-[color:var(--color-paper)]"
        >
          Register as employer
        </Link>
        <Link
          href="/login"
          className="inline-flex h-14 items-center justify-center rounded-[14px] bg-[color:var(--color-jade)] px-6 text-[15px] font-semibold text-white"
        >
          I already have an account
        </Link>
        <Link
          href="/product"
          className="inline-flex h-14 items-center justify-center rounded-[14px] border border-[color:var(--color-line)] bg-[color:var(--color-surface)] px-6 text-[15px] font-semibold text-[color:var(--color-ink)]"
        >
          How it works
        </Link>
      </div>
    </main>
  );
}
