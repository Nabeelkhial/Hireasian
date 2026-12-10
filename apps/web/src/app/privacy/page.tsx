import Link from "next/link";

export default function PrivacyPage() {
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
        Privacy
      </h1>
      <p className="mt-2 text-sm text-[color:var(--color-muted)]">
        Draft for closed internal beta — not a final legal policy.
      </p>
      <div className="mt-8 space-y-4 text-[15px] leading-relaxed text-[color:var(--color-ink)]">
        <p>
          OpenJobClaw is a global jobs and hiring platform. We process account,
          profile, resume, and application data to operate matching and hiring
          workflows.
        </p>
        <p>
          We do not use name, photo, age, gender, ethnicity, religion, or
          nationality as ranking features. Match scores are fit explanations —
          never a chance of getting hired.
        </p>
        <p>
          Autonomous applications require explicit consent and remain limited to
          eligible in-platform employer jobs. You can export or delete your
          candidate account from authenticated account settings / API.
        </p>
        <p>
          Outbound email and push delivery are only active when the operator has
          configured providers. Until then, delivery paths report as blocked.
        </p>
        <p>
          Contact the operator running your deployment for data requests during
          beta. A production DPA and jurisdiction-specific notices will ship
          before public launch.
        </p>
      </div>
      <p className="mt-10 text-sm text-[color:var(--color-muted)]">
        <Link href="/terms" className="underline-offset-2 hover:underline">
          Terms
        </Link>
      </p>
    </main>
  );
}
