"use client";
import { useQuery } from "@tanstack/react-query";
import Badge, { type BadgeTone } from "@/components/ui/Badge";
import { useLang } from "@/components/ui/useLang";
import { useT } from "@/components/ui/useT";
import { fillNum } from "@/lib/format";
import { fetchTriage, type Triage } from "@/lib/triage-api";
import AiSuggestionNote from "@/components/ui/AiSuggestionNote";

const TONE: Record<string, BadgeTone> = { low: "neutral", normal: "info", high: "warning", urgent: "danger" };

/** One gauge: a labelled meter with the number as text, so it never relies on colour alone. `value` null means withheld (shown dashed, no number). */
function Gauge({ label, value, aria, text, children }: { label: string; value: number | null; aria: string; text: string; children?: React.ReactNode }) {
  return (
    <div className="space-y-1">
      <div className="flex items-baseline justify-between gap-2">
        <span className="text-sm font-medium">{label}</span>
        <span className="text-sm tabular-nums">{value === null ? "—" : text}</span>
      </div>
      <div role="meter" aria-label={aria} aria-valuemin={0} aria-valuemax={100} aria-valuenow={value ?? undefined} aria-valuetext={value === null ? undefined : text}
        className={`h-3 w-full overflow-hidden rounded-full ${value === null ? "border border-dashed border-line bg-white" : "bg-slate-200"}`}>
        {value !== null && <div className="h-full rounded-full bg-teal-strong" style={{ width: `${value}%` }} />}
      </div>
      {children}
    </div>
  );
}

/** The case's gauges for staff: how serious, how sure, where every point comes from, and a withheld state. A suggestion only: it changes nothing. */
export default function TriagePanel({ refNo }: { refNo: string }) {
  const t = useT();
  const lang = useLang();
  const q = useQuery({ queryKey: ["office-triage", refNo], queryFn: () => fetchTriage(refNo), staleTime: 60_000 });
  const n = (k: string, v: Record<string, string | number>) => fillNum(t[k as keyof typeof t] as string, v, lang);
  const tr: Triage | undefined = q.data;

  return (
    <div className="space-y-3" aria-live="polite">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-medium">{t.tgTitle}</h3>
        {tr && !tr.withheld && tr.level && <Badge tone={TONE[tr.level]} icon="◆">{n("tgLevelIs", { level: t[`tgLevel_${tr.level}` as keyof typeof t] as string })}</Badge>}
      </div>
      <p className="text-xs text-muted">{t.tgLead}</p>
      <AiSuggestionNote t={t} />
      {q.isPending && <p className="text-sm text-muted">{t.tgLoading}</p>}
      {q.isError && <p className="text-sm text-muted">{t.tgError}</p>}
      {tr && (
        <>
          {tr.emergency && <p role="alert" className="rounded-lg border border-danger/40 bg-danger/10 p-3 text-sm font-medium text-danger">{t.tgEmergency}</p>}
          {!tr.emergency && tr.dangerOverride && <p role="note" className="rounded-lg border border-amber/60 bg-amber/20 p-3 text-sm text-amber-900">{t.tgDangerShown}</p>}
          <div className="grid gap-4 sm:grid-cols-2">
            <Gauge label={t.tgSerious} value={tr.withheld ? null : tr.serious} aria={n("tgMeterSerious", { n: tr.serious })} text={n("tgOf", { n: tr.serious })} />
            <Gauge label={t.tgSure} value={tr.sure} aria={n("tgMeterSure", { n: tr.sure })} text={n("tgOf", { n: tr.sure })} />
          </div>
          {tr.withheld && (
            <div role="note" className="space-y-1 rounded-lg border border-line bg-slate-50 p-3 text-sm">
              <p className="font-medium">{t.tgWithheldTitle}</p>
              <p>{tr.withheldWhy === "model_unsure" ? t.tgWithheldModel : t.tgWithheldThin}</p>
            </div>
          )}
          {tr.modelConfidence !== null && tr.checks.reduce((a, c) => a + c.points, 0) > tr.sure && <p className="text-xs text-muted">{t.tgModelCap}</p>}

          <details className="rounded-lg border border-line p-3" open={tr.withheld}>
            <summary className="min-h-11 cursor-pointer text-sm font-medium">{t.tgPartsTitle}</summary>
            {tr.parts.length === 0 ? <p className="mt-2 text-sm text-muted">{t.tgError}</p> : <ul className="mt-2 space-y-2">
              {tr.parts.map((p) => (
                <li key={p.id} className="space-y-0.5">
                  <div className="flex items-baseline justify-between gap-2 text-sm"><span>{t[`tgPart_${p.id}` as keyof typeof t] as string}</span><span className="text-xs tabular-nums text-muted">{n("tgPoints", { n: p.points, max: p.max })}</span></div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200" aria-hidden><div className="h-full bg-civic" style={{ width: `${(100 * p.points) / p.max}%` }} /></div>
                  {p.hit && p.id !== "category" && <p className="text-xs text-muted">{t.tgHit} <span lang={/[^\x00-\x7f]/.test(p.hit) ? "bn" : undefined}>{p.hit}</span></p>}
                </li>
              ))}
            </ul>}
          </details>

          <details className="rounded-lg border border-line p-3">
            <summary className="min-h-11 cursor-pointer text-sm font-medium">{t.tgChecksTitle}</summary>
            <ul className="mt-2 space-y-1 text-sm">
              {tr.checks.map((c) => <li key={c.id}><span aria-hidden>{c.points > 0 ? "✓ " : "✗ "}</span>{t[`tgCheck_${c.id}` as keyof typeof t] as string}</li>)}
            </ul>
            {tr.checks.some((c) => c.points === 0) && (
              <p className="mt-2 text-xs text-muted">{t.tgMissingHint} {tr.checks.filter((c) => c.points === 0).map((c) => t[`tgCheck_${c.id}` as keyof typeof t] as string).join("; ")}</p>
            )}
          </details>
          <p className="text-xs text-muted">{t.tgNotDecision} {n("tgRules", { v: tr.version })}</p>
        </>
      )}
    </div>
  );
}
