"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { EmployerLogo } from "./EmployerLogo";
import { useEmployerSession } from "./EmployerSessionProvider";
import { Badge } from "./ui/Badge";
import { verificationBadgeVariant, verificationLabel } from "@/lib/employer-labels";

const mainNav = [
  { href: "/employer", label: "Overview", exact: true },
  { href: "/employer/jobs", label: "Jobs" },
  { href: "/employer/talent", label: "Talent" },
  { href: "/employer/assistant", label: "Assistant" },
];

const moreNav = [
  { href: "/employer/messages", label: "Messages" },
  { href: "/employer/team", label: "Team" },
  { href: "/employer/interviews", label: "Interviews" },
  { href: "/employer/settings", label: "Settings" },
  { href: "/employer/notifications", label: "Notifications" },
  { href: "/employer/billing", label: "Billing" },
];

function NavLink({
  href,
  label,
  exact,
}: {
  href: string;
  label: string;
  exact?: boolean;
}) {
  const pathname = usePathname();
  const active = exact ? pathname === href : pathname.startsWith(href);
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={`flex min-h-[var(--size-touch)] items-center rounded-[var(--radius-button)] px-3 text-[length:var(--fontSize-small)] font-semibold transition ${
        active
          ? "bg-[color:var(--color-ink)] text-[color:var(--color-paper)]"
          : "text-[color:var(--color-ink)] hover:bg-[color:var(--color-surface)]"
      }`}
    >
      {label}
    </Link>
  );
}

function MobileTabLink({
  href,
  label,
  exact,
}: {
  href: string;
  label: string;
  exact?: boolean;
}) {
  const pathname = usePathname();
  const active = exact ? pathname === href : pathname.startsWith(href);
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={`flex flex-1 flex-col items-center justify-center gap-0.5 text-[length:var(--fontSize-label)] font-semibold ${
        active ? "text-[color:var(--color-jade)]" : "text-[color:var(--color-muted)]"
      }`}
    >
      <span className="min-h-[var(--size-touch)] min-w-[var(--size-touch)] content-center text-center">
        {label}
      </span>
    </Link>
  );
}

export function EmployerShell({ children }: { children: ReactNode }) {
  const { user, organizations, orgId, org, setOrgId, signOut, loading } = useEmployerSession();

  return (
    <div className="flex min-h-screen flex-col bg-[color:var(--color-paper)] text-[color:var(--color-ink)] md:flex-row">
      <aside className="hidden w-56 shrink-0 flex-col border-r border-[color:var(--color-divider)] bg-[color:var(--color-paper)] p-4 md:flex lg:w-64">
        <div className="mb-6 flex items-center gap-3 px-2">
          <EmployerLogo />
          <span
            className="text-[length:var(--fontSize-title)] font-bold tracking-[-0.03em]"
            style={{ fontFamily: "var(--font-display)" }}
          >
            Employer
          </span>
        </div>
        <div className="mb-4 px-2">
          <label className="text-[length:var(--fontSize-label)] font-semibold uppercase tracking-wide text-[color:var(--color-muted)]">
            Organization
          </label>
          <select
            className="mt-1.5 w-full min-h-[var(--size-touch)] rounded-[var(--radius-input)] border border-[color:var(--color-line)] bg-[color:var(--color-surface)] px-3 text-[length:var(--fontSize-small)]"
            value={orgId ?? ""}
            onChange={(e) => setOrgId(e.target.value)}
            disabled={loading || organizations.length === 0}
            aria-label="Switch organization"
          >
            {organizations.map((o) => (
              <option key={o.id} value={o.id}>
                {o.name}
              </option>
            ))}
          </select>
          {org ? (
            <div className="mt-2">
              <Badge tone={verificationBadgeVariant(org.verification_status)}>
                {verificationLabel(org.verification_status)}
              </Badge>
            </div>
          ) : null}
        </div>
        <nav className="flex flex-1 flex-col gap-1" aria-label="Employer primary">
          {mainNav.map((item) => (
            <NavLink key={item.href} {...item} />
          ))}
          <p className="mt-4 px-3 text-[length:var(--fontSize-label)] font-semibold uppercase tracking-wide text-[color:var(--color-muted)]">
            More
          </p>
          {moreNav.map((item) => (
            <NavLink key={item.href} {...item} />
          ))}
        </nav>
        <div className="mt-auto border-t border-[color:var(--color-divider)] pt-4">
          <p className="truncate px-3 text-[length:var(--fontSize-small)] text-[color:var(--color-muted)]">
            {user?.email}
          </p>
          <button
            type="button"
            onClick={signOut}
            className="mt-2 w-full min-h-[var(--size-touch)] rounded-[var(--radius-button)] px-3 text-left text-[length:var(--fontSize-small)] font-semibold text-[color:var(--color-jade)] hover:bg-[color:var(--color-tint-green)]"
          >
            Sign out
          </button>
        </div>
      </aside>

      <div className="flex min-h-screen flex-1 flex-col">
        <header className="flex min-h-[var(--size-header)] items-center gap-3 border-b border-[color:var(--color-divider)] bg-[color:var(--color-paper)] px-[var(--space-screenX)] md:hidden">
          <EmployerLogo size={28} />
          <h1
            className="flex-1 text-lg font-bold tracking-[-0.03em]"
            style={{ fontFamily: "var(--font-display)" }}
          >
            {org?.name ?? "OpenJobClaw"}
          </h1>
          {org ? (
            <Badge tone={verificationBadgeVariant(org.verification_status)}>
              {verificationLabel(org.verification_status)}
            </Badge>
          ) : null}
        </header>

        <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-6 px-[var(--space-screenX)] py-6 pb-28 md:pb-8">
          {children}
        </main>

        <nav
          className="fixed bottom-0 left-0 right-0 z-20 flex min-h-[var(--size-tabBar)] items-stretch justify-around border-t border-[color:var(--color-divider)] bg-[color:var(--color-surface)] px-2 pb-safe md:hidden"
          aria-label="Employer mobile tabs"
        >
          {mainNav.map((item) => (
            <MobileTabLink key={item.href} {...item} />
          ))}
        </nav>
      </div>
    </div>
  );
}