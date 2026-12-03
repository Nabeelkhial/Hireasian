"use client";

import { useEffect, type ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";
import { getEmployerToken } from "@/lib/employer-auth";
import { EmployerSessionProvider, useEmployerSession } from "./EmployerSessionProvider";
import { EmployerShell } from "./EmployerShell";
import { Button } from "./ui/Button";
import { ErrorState, LoadingBlock } from "./ui/DataStates";

const PUBLIC_PATHS = new Set([
  "/employer/login",
  "/employer/register",
]);

function GateInner({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const isPublic = PUBLIC_PATHS.has(pathname);
  const { loading, user, error, refresh, signOut } = useEmployerSession();

  useEffect(() => {
    if (isPublic) return;
    const token = getEmployerToken();
    if (!token) {
      router.replace(`/employer/login?next=${encodeURIComponent(pathname)}`);
    }
  }, [isPublic, pathname, router]);

  if (isPublic) {
    return <>{children}</>;
  }

  if (!getEmployerToken()) {
    return <LoadingBlock label="Redirecting to sign in…" />;
  }

  if (loading && !user) {
    return <LoadingBlock label="Loading your workspace…" />;
  }

  if (error && !user) {
    return (
      <div className="mx-auto flex min-h-[60vh] max-w-lg flex-col justify-center gap-4 px-6 py-16">
        <ErrorState message={error} onRetry={() => void refresh()} />
        <div className="flex justify-center gap-3">
          <Button variant="secondary" onClick={() => signOut()}>
            Sign in again
          </Button>
        </div>
      </div>
    );
  }

  if (pathname === "/employer/onboarding") {
    return <>{children}</>;
  }

  return <EmployerShell>{children}</EmployerShell>;
}

export function EmployerAuthGate({ children }: { children: ReactNode }) {
  return (
    <EmployerSessionProvider>
      <GateInner>{children}</GateInner>
    </EmployerSessionProvider>
  );
}