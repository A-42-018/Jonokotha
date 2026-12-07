"use client";
import { useId, type InputHTMLAttributes, type ReactNode } from "react";
import type { Lang } from "@/lib/i18n";
import { controlClass, FieldError, FieldHint, FieldLabel, fieldIds } from "./Field";
import { cx } from "./cx";
import { useT } from "./useT";

export type InputProps = Omit<InputHTMLAttributes<HTMLInputElement>, "size"> & {
  label: string;
  hint?: string;
  /** When set the field is invalid: red border, icon, message, aria-invalid. */
  error?: string;
  /** Marks a non-required field as "(optional)". */
  optional?: boolean;
  lang?: Lang;
  /** Shown at the end of the label row, such as a "forgot password?" link. */
  labelAside?: ReactNode;
  /** Shown inside the field at its end, such as a show-password button. Give the input end padding to clear it. */
  trailing?: ReactNode;
};

export default function Input({ label, hint, error, optional, lang, id, className, labelAside, trailing, ...rest }: InputProps) {
  const t = useT(lang);
  const auto = useId();
  const fid = id ?? auto;
  const { hintId, errorId, describedBy } = fieldIds(fid, { hint, error });
  return (
    <div>
      {labelAside ? (
        <div className="flex flex-wrap items-end justify-between gap-x-3">
          <FieldLabel htmlFor={fid} optional={optional ? t.uiOptional : undefined}>{label}</FieldLabel>
          {labelAside}
        </div>
      ) : (
        <FieldLabel htmlFor={fid} optional={optional ? t.uiOptional : undefined}>{label}</FieldLabel>
      )}
      {trailing ? (
        <div className="relative">
          <input id={fid} aria-invalid={error ? true : undefined} aria-describedby={describedBy} className={cx(controlClass(!!error), className)} {...rest} />
          <div className="absolute inset-y-0 end-0 flex items-center pe-1">{trailing}</div>
        </div>
      ) : (
        <input id={fid} aria-invalid={error ? true : undefined} aria-describedby={describedBy} className={cx(controlClass(!!error), className)} {...rest} />
      )}
      {hint && <FieldHint id={hintId}>{hint}</FieldHint>}
      {error && <FieldError id={errorId} prefix={t.uiError}>{error}</FieldError>}
    </div>
  );
}
