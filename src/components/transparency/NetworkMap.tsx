"use client";
import { useState } from "react";
import { cx } from "@/components/ui/cx";
import type { Network } from "@/lib/network";

/** The diagram. Choosing a category or an office lights up its lines; choosing it again shows everything. */
export default function NetworkMap({ net, label }: { net: Network; label: string }) {
  const [chosen, setChosen] = useState<string | null>(null);
  const on = (l: Network["links"][number]) => chosen === null || l.category === chosen || l.office === chosen;
  const lit = new Set(net.links.filter(on).flatMap((l) => [l.category, l.office]));
  const button = (id: string, text: string, y: number, side: "category" | "office") => (
    <button
      key={id}
      type="button"
      aria-pressed={chosen === id}
      onClick={() => setChosen(chosen === id ? null : id)}
      style={{ top: y - net.row / 2 + 2, height: net.row - 4 }}
      className={cx(
        "absolute inset-x-0 flex items-center rounded-lg border px-2 text-sm leading-tight transition-opacity",
        side === "category" ? "justify-end text-end" : "justify-start text-start",
        chosen === id ? "border-civic bg-civic/10 font-semibold" : "border-slate-200 bg-white",
        !lit.has(id) && "opacity-40",
      )}
    >
      <span className="line-clamp-2">{text}</span>
    </button>
  );
  return (
    <div role="group" aria-label={label} className="grid grid-cols-[minmax(0,1fr)_minmax(3rem,0.6fr)_minmax(0,1fr)]" style={{ height: net.height }}>
      <div className="relative">{net.categories.map((c) => button(c.id, c.label, c.y, "category"))}</div>
      <svg aria-hidden viewBox={`0 0 100 ${net.height}`} preserveAspectRatio="none" className="size-full">
        {net.links.map((l) => (
          <path key={l.category} d={l.d} fill="none" vectorEffect="non-scaling-stroke" className={on(l) ? "stroke-civic" : "stroke-slate-300"} strokeWidth={chosen && on(l) ? 3 : 1.5} />
        ))}
      </svg>
      <div className="relative">{net.offices.map((o) => button(o.id, o.label, o.y, "office"))}</div>
    </div>
  );
}
