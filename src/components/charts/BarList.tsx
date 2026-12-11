import { fmtNum } from "@/lib/format";
import type { Lang } from "@/lib/i18n";

const FILL = ["bg-civic", "bg-amber", "bg-teal", "bg-danger", "bg-leaf"];

/** Flat horizontal bars, one row each. The label and the number are written out, so nothing depends on colour or length alone. */
export default function BarList({ rows, lang }: { rows: { key: string; label: string; value: number }[]; lang: Lang }) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  return (
    <ul className="space-y-3" role="list">
      {rows.map((r, i) => (
        <li key={r.key}>
          <p className="flex items-baseline justify-between gap-3 text-sm">
            <span className="min-w-0 break-words [overflow-wrap:anywhere]">{r.label}</span>
            <span className="shrink-0 font-semibold">{fmtNum(r.value, lang)}</span>
          </p>
          <div aria-hidden className="jk-track mt-1 h-2.5 overflow-hidden rounded-full">
            <div className={`h-full rounded-full ${FILL[i % FILL.length]}`} style={{ width: `${(r.value / max) * 100}%` }} />
          </div>
        </li>
      ))}
    </ul>
  );
}
