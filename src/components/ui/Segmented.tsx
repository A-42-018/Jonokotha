"use client";
import { useId, type ReactNode } from "react";

export type SegmentedOption = { value: string; label: string; icon?: ReactNode };

/**
 * One choice out of a few, drawn as pills. Native radios underneath, so the arrow keys and screen readers work as usual.
 * `fit` keeps each pill as wide as its words (filter rows); `legendHidden` keeps the legend for screen readers only.
 */
export default function Segmented({ legend, options, value, onChange, legendHidden = false, fit = false }: {
  legend: string;
  legendHidden?: boolean;
  fit?: boolean;
  options: SegmentedOption[];
  value: string;
  onChange: (value: string) => void;
}) {
  const name = useId();
  return (
    <fieldset className="min-w-0 border-0 p-0">
      <legend className={legendHidden ? "sr-only" : "mb-2 p-0 font-medium"}>{legend}</legend>
      <div className="flex flex-wrap gap-2">
        {options.map((o) => (
          <label key={o.value} className={`jk-seg flex min-h-11 ${fit ? "" : "flex-auto"} cursor-pointer items-center justify-center gap-2 rounded-full px-4 py-2 text-center font-semibold leading-snug`}>
            <input type="radio" name={name} value={o.value} checked={value === o.value} onChange={() => onChange(o.value)} className="sr-only" />
            {o.icon}
            {o.label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
