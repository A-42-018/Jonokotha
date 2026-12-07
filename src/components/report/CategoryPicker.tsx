"use client";
import { useId, type ReactNode } from "react";
import type { Dict } from "@/lib/i18n";
import { CATEGORIES, type Category } from "@/lib/categories";
import { FieldError } from "../ui/Field";
import { cx } from "../ui/cx";

/** Category tiles with the cat-* illustrations. A native radio group: arrow keys, one tab stop, whole tile is the target. */
export default function CategoryPicker({ t, value, onChange, error, badge, legend }: {
  t: Dict;
  value: Category | undefined;
  onChange: (c: Category) => void;
  error?: string;
  badge?: ReactNode;
  /** Heading over the tiles; defaults to the plain field name. */
  legend?: string;
}) {
  const gid = useId();
  const errorId = error ? `${gid}-error` : undefined;
  return (
    <fieldset aria-describedby={errorId} className="min-w-0 border-0 p-0">
      <legend className="mb-3 flex w-full flex-wrap items-center gap-2 p-0 text-lg font-semibold">
        <span>{legend ?? t.fCategory}</span>
        {badge}
      </legend>
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 sm:gap-3 md:grid-cols-4">
        {CATEGORIES.map((c) => (
          <label
            key={c}
            className={cx(
              "jk-cat-tile jk-raise group relative flex min-h-28 cursor-pointer flex-col items-center justify-center gap-1.5 rounded-xl border bg-white p-2.5 text-center text-sm leading-snug",
              "border-line has-[:checked]:border-civic has-[:checked]:bg-civic/5 has-[:checked]:ring-1 has-[:checked]:ring-civic",
              "has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-civic",
              error && "border-danger",
            )}
          >
            <input
              type="radio"
              name={`${gid}-category`}
              value={c}
              checked={value === c}
              onChange={() => onChange(c)}
              className="sr-only"
            />
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img loading="lazy" decoding="async" src={`/illustrations/home/cat-${c}.webp`} alt="" width={48} height={48} className="size-12" />
            <span className="font-medium text-foreground">{t.cats[c]}</span>
            <span
              aria-hidden
              className="absolute end-2 top-2 inline-flex size-5 items-center justify-center rounded-full bg-civic text-white opacity-0 group-has-[:checked]:opacity-100"
            >
              <svg viewBox="0 0 24 24" className="size-3.5" fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round"><path d="m5 12.5 4.5 4.5L19 7.5" /></svg>
            </span>
          </label>
        ))}
      </div>
      {error && <FieldError id={errorId} prefix={t.uiError}>{error}</FieldError>}
    </fieldset>
  );
}
