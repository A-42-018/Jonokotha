"use client";
import AskAboutLink from "@/components/ask/AskAboutLink";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { HelpIcon } from "@/components/help/HelpParts";
import QueryProvider from "@/components/QueryProvider";
import AsyncBlock from "@/components/ui/AsyncBlock";
import Badge from "@/components/ui/Badge";
import CapabilityLabel from "@/components/ui/CapabilityLabel";
import Card from "@/components/ui/Card";
import EmptyState from "@/components/ui/EmptyState";
import Segmented from "@/components/ui/Segmented";
import { useLang } from "@/components/ui/useLang";
import { useT } from "@/components/ui/useT";
import { fillNum, fmtDay } from "@/lib/format";
import { withDigits } from "@/lib/numerals";
import { ENTRY_KINDS, fetchBudgetEntries, fetchBudgetSources, money, type EntryKind } from "@/lib/r2-api";
import type { BudgetEntry, BudgetSource } from "@/lib/types";
import { Ext, Gate } from "./bits";

/** Budget and expenditure pages (F8.1): verified documents and the figures quoted from them. No totals, no comparisons, no estimates. */
export default function BudgetPublic(props: { constituency: string; project?: string }) {
  return <QueryProvider><Inner {...props} /></QueryProvider>;
}

function Inner({ constituency, project }: { constituency: string; project?: string }) {
  const t = useT();
  const lang = useLang();
  const [fy, setFy] = useState("");
  const [kind, setKind] = useState<EntryKind | "">("");
  const src = useQuery({ queryKey: ["budget-sources", constituency], queryFn: () => fetchBudgetSources(constituency), retry: false });
  // A project link shows that project's figures even when the visitor's chosen area is another one.
  const area = project ? undefined : constituency;
  const ent = useQuery({ queryKey: ["budget-entries", area, fy, kind, project], queryFn: () => fetchBudgetEntries(area, { ...(fy ? { fiscal_year: fy } : {}), ...(kind ? { kind } : {}), ...(project ? { project } : {}) }), retry: false, placeholderData: keepPreviousData });
  const yearsFrom = project ? (ent.data?.kind === "ok" ? ent.data.data : []) : src.data?.kind === "ok" ? src.data.data : [];
  const years = [...new Set(yearsFrom.map((s) => s.fiscal_year))].sort().reverse();
  return (
    <AsyncBlock pending={src.isPending || ent.isPending} error={src.error ?? ent.error} onRetry={() => { void src.refetch(); void ent.refetch(); }}>
      <Gate data={src.data}>
        {(sources) => (
          <div className="space-y-4">
            <p className="jk-amber-soft jk-solid flex items-start gap-2.5 rounded-2xl px-4 py-3 text-sm">
              <HelpIcon name="shield" className="mt-0.5 size-5" />
              <span>{t.r2BgNote}</span>
            </p>
            {sources.length === 0 && !project ? <EmptyState title={t.r2BgNoSources} body={t.r2BgNoSourcesBody} /> : (
              // Wide screens: figures and documents on the left, the filters at the side. On a phone the filters come first.
              <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_19rem] lg:grid-rows-[auto_1fr] lg:items-start">
                <div role="group" aria-label={t.bgrFilters} className="jk-card space-y-3 rounded-2xl p-4 lg:col-start-2 lg:row-start-1">
                  <Segmented legend={t.r2Fy} fit value={fy || "all"} onChange={(v) => setFy(v === "all" ? "" : v)} options={[{ value: "all", label: t.r2FyAll }, ...years.map((y) => ({ value: y, label: withDigits(y, lang) }))]} />
                  <Segmented legend={t.r2BgKinds} fit value={kind || "all"} onChange={(v) => setKind(v === "all" ? "" : (v as EntryKind))} options={[{ value: "all", label: t.pjrAll }, ...ENTRY_KINDS.map((k) => ({ value: k, label: t[`r2BgKind_${k}`] }))]} />
                </div>
                <div className="min-w-0 space-y-4 lg:col-start-1 lg:row-span-2 lg:row-start-1">
                  <section aria-labelledby="bg-entries" className="jk-card space-y-3 rounded-2xl p-4 sm:p-5">
                    <h2 id="bg-entries" className="jk-h2">{t.r2BgEntries}</h2>
                    {ent.data?.kind === "ok" && ent.data.data.length === 0 ? <p className="text-muted">{t.r2BgNoEntries}</p> : (
                      <ul className="space-y-3">{(ent.data?.kind === "ok" ? ent.data.data : []).map((e) => <li key={e.id}><Entry e={e} lang={lang} /></li>)}</ul>
                    )}
                  </section>
                  {!project && (
                    <section aria-labelledby="bg-sources" className="space-y-3">
                      <h2 id="bg-sources" className="jk-h2">{t.r2BgSources}</h2>
                      <ul className="space-y-3">{sources.filter((s) => !fy || s.fiscal_year === fy).map((s) => <li key={s.ref}><Source s={s} lang={lang} /></li>)}</ul>
                    </section>
                  )}
                </div>
                <div className="jk-card space-y-1 rounded-2xl p-4 lg:col-start-2 lg:row-start-2">
                  <h2 className="font-bold">{t.bgrWrongTitle}</h2>
                  <p className="text-sm">{t.bgrWrongBody}</p>
                </div>
              </div>
            )}
          </div>
        )}
      </Gate>
    </AsyncBlock>
  );
}

function Entry({ e, lang }: { e: BudgetEntry; lang: "bn" | "en" }) {
  const t = useT();
  return (
    <article className="jk-sand space-y-1.5 rounded-xl p-3">
      <div className="flex flex-wrap items-start justify-between gap-x-4">
        <h3 className="min-w-0 break-words font-bold">{e.label}</h3>
        <p className="text-xl font-bold text-civic">{money(e.amount, e.currency, lang)}</p>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <Badge tone={e.kind === "spent" ? "warning" : e.kind === "released" ? "info" : "neutral"}>{t[`r2BgKind_${e.kind}`]}</Badge>
        <Badge tone="success" icon="✓">{t.r2Verified}</Badge>
        {e.is_sample && <CapabilityLabel status="sample" />}
        <span className="text-sm">{withDigits(e.fiscal_year, lang)}</span>
      </div>
      <p className="text-sm">
        {t.r2Source}: <Ext href={e.source_url}>{e.source_title}</Ext> · {fillNum(t.r2Page, { page: withDigits(e.source_page, lang) }, lang)} · {fillNum(t.r2Checked, { date: fmtDay(e.verified_at, lang) }, lang)}
      </p>
      {e.project_ref && <p className="text-sm">{fillNum(t.r2BgProject, { ref: e.project_ref }, lang)}</p>}
      <div className="pt-1"><AskAboutLink about={{ kind: "budget_entry", ref: e.id }} label={e.label} /></div>
    </article>
  );
}

function Source({ s, lang }: { s: BudgetSource; lang: "bn" | "en" }) {
  const t = useT();
  return (
    <Card as="article" title={s.title} headingAs="h3">
      <div className="mb-1 flex flex-wrap items-center gap-2">
        <Badge tone="teal">{t[`r2BgDoc_${s.doc_kind}`]}</Badge>
        <Badge tone="success" icon="✓">{t.r2Verified}</Badge>
        {s.is_sample && <CapabilityLabel status="sample" />}
        <span className="text-sm text-muted">{withDigits(s.fiscal_year, lang)}</span>
      </div>
      <p className="text-sm text-muted">{fillNum(t.r2BgPublisher, { name: s.publisher }, lang)} · {fillNum(t.r2Checked, { date: fmtDay(s.verified_at, lang) }, lang)}</p>
      <p className="mt-1"><Ext href={s.source_url}>{t.r2OpenSource}</Ext></p>
      {s.doc_sha256 && <p className="mt-1 break-all text-xs text-muted">{t.r2BgHash}: {s.doc_sha256}</p>}
    </Card>
  );
}
