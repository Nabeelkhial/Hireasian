"use client";

import type { ButtonHTMLAttributes, ReactNode } from "react";

type Variant = "primary" | "secondary" | "ghost" | "danger";

const variants: Record<Variant, string> = {
  primary:
    "bg-[color:var(--color-ink)] text-[color:var(--color-paper)] border border-[color:var(--color-ink)] hover:opacity-95",
  secondary:
    "bg-[color:var(--color-surface)] text-[color:var(--color-ink)] border border-[color:var(--color-line)] hover:bg-[color:var(--color-divider)]",
  ghost:
    "bg-transparent text-[color:var(--color-jade)] border border-transparent hover:bg-[color:var(--color-tint-green)]",
  danger:
    "bg-[color:var(--color-tint-red)] text-[color:var(--color-on-tint-red)] border border-[color:var(--color-tint-red)]",
};

export function Button({
  variant = "primary",
  className = "",
  children,
  disabled,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: Variant;
  children: ReactNode;
}) {
  const { type = "button", ...rest } = props;
  return (
    <button
      type={type}
      className={`inline-flex min-h-[var(--size-touch)] items-center justify-center gap-2 rounded-[var(--radius-button)] px-4 text-[length:var(--fontSize-small)] font-semibold transition disabled:cursor-not-allowed disabled:opacity-50 ${variants[variant]} ${className}`}
      disabled={disabled}
      {...rest}
    >
      {children}
    </button>
  );
}