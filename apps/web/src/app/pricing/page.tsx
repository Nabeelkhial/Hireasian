import Link from "next/link";

const PLANS = [
  { name: "Quarterly", cap: "10 prepares / day", note: "Price from the App Store" },
  { name: "Yearly", cap: "10 prepares / day", note: "Best value — store localized price" },
  { name: "Diamond", cap: "50 prepares / day", note: "For high-volume search" },
];

export default function PricingPage() {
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
        Plans
      </h1>
      <p className="mt-4 max-w-xl text-[15px] leading-relaxed text-[color:var(--color-muted)]">
        Swiping, matches, and the tracker stay free. Preparing applications needs a plan. Prices
        come from the App Store or Google Play — never hard-coded here. Store billing wires in at
        the end via RevenueCat.
      </p>
      <ul className="mt-10 space-y-4">
        {PLANS.map((p) => (
          <li
            key={p.name}
            className="rounded-2xl border border-[color:var(--color-line)] bg-[color:var(--color-surface)] p-5"
          >
            <p
              className="text-lg font-semibold text-[color:var(--color-ink)]"
              style={{ fontFamily: "var(--font-display)" }}
            >
              {p.name}
            </p>
            <p className="mt-1 text-[15px] text-[color:var(--color-ink)]">{p.cap}</p>
            <p className="mt-1 text-[13px] text-[color:var(--color-muted)]">{p.note}</p>
          </li>
        ))}
      </ul>
      <Link
        href="/signup"
        className="mt-10 inline-flex h-14 items-center justify-center rounded-[14px] bg-[color:var(--color-jade)] px-6 text-[15px] font-semibold text-white"
      >
        Get the app
      </Link>
    </main>
  );
}
