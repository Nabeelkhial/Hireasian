"use client";

import type { InputHTMLAttributes, TextareaHTMLAttributes } from "react";

const fieldClass =
  "w-full min-h-[var(--size-touch)] rounded-[var(--radius-input)] border border-[color:var(--color-line)] bg-[color:var(--color-surface)] px-4 text-[length:var(--fontSize-body)] text-[color:var(--color-ink)] placeholder:text-[color:var(--color-muted)] focus:outline focus:outline-2 focus:outline-offset-1 focus:outline-[color:var(--color-jade)]";

export function Input(props: InputHTMLAttributes<HTMLInputElement>) {
  const { className = "", ...rest } = props;
  return <input className={`${fieldClass} ${className}`} {...rest} />;
}

export function TextArea(props: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  const { className = "", ...rest } = props;
  return (
    <textarea
      className={`${fieldClass} min-h-[120px] resize-y py-3 ${className}`}
      {...rest}
    />
  );
}

export function FieldLabel({
  htmlFor,
  children,
  hint,
}: {
  htmlFor?: string;
  children: React.ReactNode;
  hint?: string;
}) {
  return (
    <label htmlFor={htmlFor} className="flex flex-col gap-1.5">
      <span className="text-[length:var(--fontSize-label)] font-semibold uppercase tracking-wide text-[color:var(--color-muted)]">
        {children}
      </span>
      {hint ? (
        <span className="text-[length:var(--fontSize-small)] font-normal normal-case text-[color:var(--color-muted)]">
          {hint}
        </span>
      ) : null}
    </label>
  );
}