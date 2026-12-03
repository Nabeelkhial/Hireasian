"use client";

import { Suspense } from "react";
import EmployerLoginForm from "./EmployerLoginForm";

export default function EmployerLoginPage() {
  return (
    <Suspense fallback={<main className="min-h-screen px-6 py-20">Loading…</main>}>
      <EmployerLoginForm />
    </Suspense>
  );
}