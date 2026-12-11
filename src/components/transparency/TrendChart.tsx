"use client";
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { fmtNum } from "@/lib/format";
import type { Lang } from "@/lib/i18n";

export interface ChartProps { data: { label: string; reported: number | null; solved: number | null }[]; names: { reported: string; solved: string }; lang: Lang }

/** Two bars per month. A hidden (small) count has no bar; the table beside it says so. Loaded only on /transparency. */
export default function TrendChart({ data, names, lang }: ChartProps) {
  const num = (v: unknown) => (typeof v === "number" ? fmtNum(v, lang) : String(v));
  return (
    <ResponsiveContainer width="100%" height={240}>
      <BarChart data={data} barGap={2} margin={{ top: 4, right: 4, bottom: 0, left: -12 }}>
        <CartesianGrid vertical={false} stroke="var(--color-line)" strokeOpacity={0.25} />
        <XAxis dataKey="label" interval={0} tickLine={false} axisLine={{ stroke: "var(--color-line)" }} tick={{ fill: "var(--color-muted)", fontSize: 12 }} />
        <YAxis allowDecimals={false} tickLine={false} axisLine={false} tickFormatter={num} tick={{ fill: "var(--color-muted)", fontSize: 13 }} />
        <Tooltip formatter={num} cursor={{ fill: "var(--color-line)", opacity: 0.3 }} contentStyle={{ background: "var(--trend-tip)", border: "1px solid var(--color-line)", borderRadius: 8 }} />
        <Legend iconType="square" formatter={(v) => <span style={{ color: "var(--foreground)" }}>{v}</span>} />
        <Bar dataKey="reported" name={names.reported} fill="var(--trend-reported)" radius={[4, 4, 0, 0]} maxBarSize={28} isAnimationActive={false} />
        <Bar dataKey="solved" name={names.solved} fill="var(--trend-solved)" radius={[4, 4, 0, 0]} maxBarSize={28} isAnimationActive={false} />
      </BarChart>
    </ResponsiveContainer>
  );
}
