"use client";

import { useId, useState } from "react";

type Props = {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  autoComplete?: string;
  required?: boolean;
  minLength?: number;
  name?: string;
  clearLabel?: string;
  showLabel?: string;
  hideLabel?: string;
};

function IconClear() {
  return (
    <svg
      viewBox="0 0 20 20"
      fill="none"
      aria-hidden="true"
      className="h-4 w-4"
    >
      <path
        d="M5 5l10 10M15 5L5 15"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
    </svg>
  );
}

function IconEye({ open }: { open: boolean }) {
  if (open) {
    return (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        aria-hidden="true"
        className="h-4 w-4"
      >
        <path
          d="M3 3l18 18"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
        />
        <path
          d="M10.6 10.6a2 2 0 002.8 2.8M9.9 5.1A10.5 10.5 0 0121 12c-.7 1.2-1.6 2.3-2.6 3.2M6.1 6.1C4.6 7.4 3.5 9 3 12c1.8 4.5 6 7.5 9 7.5 1.2 0 2.4-.3 3.5-.9"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    );
  }
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className="h-4 w-4"
    >
      <path
        d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <circle cx="12" cy="12" r="3" stroke="currentColor" strokeWidth="1.8" />
    </svg>
  );
}

export default function PasswordField({
  label,
  value,
  onChange,
  placeholder,
  autoComplete = "current-password",
  required,
  minLength = 6,
  name,
  clearLabel = "Clear",
  showLabel = "Show password",
  hideLabel = "Hide password",
}: Props) {
  const id = useId();
  const [visible, setVisible] = useState(false);

  return (
    <label className="block text-sm" htmlFor={id}>
      <span className="font-medium text-studio-charcoal">{label}</span>
      <div className="relative mt-1.5">
        <input
          id={id}
          name={name}
          required={required}
          type={visible ? "text" : "password"}
          autoComplete={autoComplete}
          minLength={minLength}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          className="w-full rounded-md border border-studio-lavender/70 bg-white py-2.5 pl-3 pr-[4.5rem] outline-none ring-pink-soft/40 focus:ring-2"
        />
        <div className="absolute inset-y-0 right-1.5 flex items-center gap-0.5">
          {value ? (
            <button
              type="button"
              tabIndex={-1}
              aria-label={clearLabel}
              onClick={() => onChange("")}
              className="rounded p-1.5 text-studio-slate transition hover:bg-studio-mist hover:text-studio-charcoal"
            >
              <IconClear />
            </button>
          ) : (
            <span className="w-7" aria-hidden="true" />
          )}
          <button
            type="button"
            tabIndex={-1}
            aria-label={visible ? hideLabel : showLabel}
            aria-pressed={visible}
            onClick={() => setVisible((v) => !v)}
            className="rounded p-1.5 text-studio-slate transition hover:bg-studio-mist hover:text-studio-charcoal"
          >
            <IconEye open={visible} />
          </button>
        </div>
      </div>
    </label>
  );
}
