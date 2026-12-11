"use client";
import { useId } from "react";
import { cleanDigits, withDigits } from "@/lib/numerals";
import type { Lang } from "@/lib/i18n";
import { cx } from "./cx";

const LENGTH = 6;

/**
 * A six digit code drawn as six boxes. Underneath is one ordinary text field, so typing, pasting,
 * the phone's code autofill and screen readers work as with any other field.
 */
export default function CodeBoxes({ label, hint, value, onChange, lang, errorId }: {
  label: string; hint: string; value: string; onChange: (digits: string) => void; lang: Lang; errorId?: string;
}) {
  const id = useId();
  const hintId = `${id}-hint`;
  const shown = withDigits(value, lang);
  const next = Math.min(value.length, LENGTH - 1);
  return (
    <div className="text-center">
      <label htmlFor={id} className="mb-2 block font-medium">{label}</label>
      <div dir="ltr" className="group relative">
        <input
          id={id}
          inputMode="numeric"
          autoComplete="one-time-code"
          value={value}
          onChange={(e) => onChange(cleanDigits(e.target.value).replace(/\D/g, "").slice(0, LENGTH))}
          // The text is invisible, so keep the cursor at the end: typing always fills the next empty box.
          onClick={(e) => e.currentTarget.setSelectionRange(value.length, value.length)}
          aria-invalid={errorId ? true : undefined}
          aria-describedby={errorId ? `${hintId} ${errorId}` : hintId}
          className="absolute inset-0 z-10 w-full cursor-text text-base opacity-0"
        />
        <div aria-hidden className="flex justify-center gap-2">
          {Array.from({ length: LENGTH }, (_, i) => (
            <span
              key={i}
              data-code-box
              className={cx(
                "flex h-14 w-full max-w-12 items-center justify-center rounded-xl border-2 bg-white text-2xl font-bold",
                errorId ? "border-danger" : "border-line",
                i === next && "group-focus-within:border-civic group-focus-within:outline-2 group-focus-within:outline-offset-2 group-focus-within:outline-civic",
              )}
            >
              {shown[i] ?? ""}
            </span>
          ))}
        </div>
      </div>
      <p id={hintId} className="mt-2 text-sm text-muted">{hint}</p>
    </div>
  );
}
