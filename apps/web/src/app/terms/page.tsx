import Link from "next/link";

export default function TermsPage() {
  return (
    <main className="mx-auto min-h-screen max-w-2xl px-6 py-12">
      <p className="text-sm text-[color:var(--color-muted)]">
        <Link href="/" className="underline-offset-2 hover:underline">
          OpenJobClaw
        </Link>
      </p>
      <h1
        className="mt-6 text-3xl font-bold tracking-[-0.02em] text-[color:var(--color-ink)]"
        style={{ fontFamily: "var(--font-display)" }}
      >
        Terms
      </h1>
      <p className="mt-2 text-sm text-[color:var(--color-muted)]">
        Draft for closed internal beta — not a final legal agreement.
      </p>
      <div className="mt-8 space-y-4 text-[15px] leading-relaxed text-[color:var(--color-ink)]">
        <p>
          OpenJobClaw provides job discovery, matching, resume tools, and employer
          hiring workflows for candidates and employers worldwide. Geographic
          corridors are go-to-market priorities, not platform restrictions.
        </p>
        <p>
          You must provide accurate information. Do not fabricate work
          authorization, experience, or identity. Swiping on a job is interest —
          not application consent.
        </p>
        <p>
          Assisted apply is the default. Autonomous apply, where available,
          requires separate consent and only targets eligible OpenJobClaw
          employer jobs. We do not claim an application was submitted without
          evidence.
        </p>
        <p>
          Paid subscriptions and store billing are not live until store
          accounts and receipt validation are configured. Lab entitlements are
          for testing only.
        </p>
        <p>
          These draft terms will be replaced with counsel-reviewed terms before
          public commercial launch.
        </p>
      </div>
      <p className="mt-10 text-sm text-[color:var(--color-muted)]">
        <Link href="/privacy" className="underline-offset-2 hover:underline">
          Privacy
        </Link>
      </p>
    </main>
  );
}
