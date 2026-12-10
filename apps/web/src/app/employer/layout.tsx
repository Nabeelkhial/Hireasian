import type { Metadata } from "next";
import { EmployerAuthGate } from "@/components/employer/EmployerAuthGate";

export const metadata: Metadata = {
  title: "Employer · OpenJobClaw",
  description: "Recruit with ranked candidates and transparent fit scores.",
};

export default function EmployerLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-[color:var(--color-paper)] text-[color:var(--color-ink)]">
      <EmployerAuthGate>{children}</EmployerAuthGate>
    </div>
  );
}