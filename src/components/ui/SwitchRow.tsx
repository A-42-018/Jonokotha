"use client";
import { useId, type InputHTMLAttributes } from "react";

/** An on/off setting: words on the left, a switch on the right. It is a native checkbox that only looks like a switch. */
export default function SwitchRow({ label, hint, ...rest }: Omit<InputHTMLAttributes<HTMLInputElement>, "type" | "className" | "id"> & { label: string; hint?: string }) {
  const id = useId();
  const hintId = hint ? `${id}-hint` : undefined;
  return (
    <div className="flex min-h-12 items-center justify-between gap-4 py-1.5">
      <div className="min-w-0">
        <label htmlFor={id} className="block cursor-pointer font-semibold leading-6">{label}</label>
        {hint && <p id={hintId} className="text-sm text-muted">{hint}</p>}
      </div>
      <input id={id} type="checkbox" aria-describedby={hintId} className="jk-switch shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-civic disabled:cursor-not-allowed disabled:opacity-50" {...rest} />
    </div>
  );
}
