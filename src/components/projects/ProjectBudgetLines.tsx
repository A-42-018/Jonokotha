"use client";
import { useQuery } from "@tanstack/react-query";
import CapabilityLabel from "@/components/ui/CapabilityLabel";
import { useLang } from "@/components/ui/useLang";
import { useT } from "@/components/ui/useT";
import { withDigits } from "@/lib/numerals";
import { fetchBudgetEntries, money } from "@/lib/r2-api";
import { safeHref } from "@/lib/safe";

/** P5-12: the checked budget lines linked to this project, each with its document and page. Listed, not added up: lines from different documents can overlap. */
export default function ProjectBudgetLines({ refId }: { refId: string }) {
  const t = useT();
  const lang = useLang();
  const q = useQuery({ queryKey: ["project-budget-lines", refId], queryFn: () => fetchBudgetEntries(undefined, { project: refId }), retry: false });
  if (q.isError) return <p role="alert" className="text-sm text-muted">{t.pdLinesFail}</p>;
  if (q.data?.kind !== "ok") return null;
  const lines = q.data.data;
  if (lines.length === 0) return <p className="text-sm text-muted">{t.pdNoLines}</p>;
  return (
    <div className="space-y-2 border-t border-slate-200 pt-3">
      <h3 className="text-sm font-semibold">{t.pdLinesTitle}</h3>
      <ul className="space-y-2">
        {lines.slice(0, 6).map((e) => (
          <li key={e.id} className="text-sm">
            <p className="flex flex-wrap items-baseline justify-between gap-x-3">
              <span className="min-w-0 break-words">{t[`r2BgKind_${e.kind}`]}: {e.label}</span>
              <strong>{money(e.amount, e.currency, lang)}</strong>
            </p>
            <p className="text-muted">
              {withDigits(e.fiscal_year, lang)} · <a href={safeHref(e.source_url)} target="_blank" rel="noopener noreferrer" className="break-words text-civic underline">{e.source_title}</a>, {t.r2Page.replace("{page}", withDigits(e.source_page, lang))}
              {e.is_sample && <> <CapabilityLabel status="sample" /></>}
            </p>
          </li>
        ))}
      </ul>
    </div>
  );
}
