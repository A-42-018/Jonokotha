"use client";
import Link from "next/link";
import Badge from "@/components/ui/Badge";
import { useT } from "@/components/ui/useT";
import { sourceHref, type SourceKind } from "@/lib/themes/core";
import type { ThemeSource } from "@/lib/themes/service";

/** The texts a theme was made from. Every one is a link to the original; nothing here says who wrote it. */
export default function SourceList({ sources }: { sources: ThemeSource[] }) {
  const t = useT();
  const kind: Record<SourceKind, string> = { issue: t.vtSourceIssue, idea: t.vtSourceIdea, question: t.vtSourceQuestion, statement: t.vtSourceStatement };
  return (
    <details className="rounded-xl border border-line/60 bg-slate-50 p-3">
      <summary className="min-h-11 cursor-pointer py-2 font-medium text-civic">{t.vtSources}</summary>
      <ul className="mt-2 space-y-3">
        {sources.map((s) => (
          <li key={`${s.kind}:${s.ref}`} className="space-y-1">
            <div className="flex flex-wrap items-center gap-2"><Badge tone="neutral">{kind[s.kind]}</Badge>{s.gone && <span className="text-sm text-muted">{t.vtSourcesGone}</span>}</div>
            {s.title && <p className="font-medium break-words">{s.title}</p>}
            {s.excerpt && <p className="text-sm text-muted break-words">{s.excerpt}</p>}
            {!s.gone && s.link_ref && <Link href={sourceHref(s.kind, s.link_ref)} className="inline-flex min-h-11 items-center text-civic underline">{t.vtOpenSource}</Link>}
          </li>
        ))}
      </ul>
    </details>
  );
}
