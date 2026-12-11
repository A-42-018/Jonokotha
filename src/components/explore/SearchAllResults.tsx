"use client";
import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useEffect, useState } from "react";
import Card from "@/components/ui/Card";
import { useLang } from "@/components/ui/useLang";
import { useT } from "@/components/ui/useT";
import { fmtDate } from "@/lib/format";
import { fetchSearch, hitHref, NOTICE_HIT_LABEL, SEARCH_MIN, type SearchHit } from "@/lib/search-api";

/**
 * Server-side search over every public record of the area (WP 17 b), shown under the search box once the person has typed enough.
 * The list above only searches what it has loaded; this asks the server, which understands Banglish ("rasta bhanga").
 * `skip` holds references the list above already shows, so nothing appears twice.
 */
export default function SearchAllResults({ q, constituency, skip }: { q: string; constituency: string; skip: ReadonlySet<string> }) {
  const t = useT();
  const lang = useLang();
  const [typed, setTyped] = useState("");
  useEffect(() => { const id = setTimeout(() => setTyped(q.trim()), 350); return () => clearTimeout(id); }, [q]);
  const on = typed.length >= SEARCH_MIN && q.trim().length >= SEARCH_MIN;
  const res = useQuery({ queryKey: ["search-all", constituency, typed], queryFn: ({ signal }) => fetchSearch(typed, constituency, signal), enabled: on, staleTime: 30_000 });
  if (!on) return null;
  const kindLabel: Record<SearchHit["kind"], string> = { issue: t.ssKindIssue, idea: t.ssKindIdea, question: t.ssKindQuestion, announcement: t.ssKindAnnouncement, project: t.ssKindProject, notice: NOTICE_HIT_LABEL[lang] };
  const hits = (res.data ?? []).filter((h) => !(h.kind === "issue" && skip.has(h.ref)));
  return (
    <section aria-label={t.ssTitle} className="space-y-2">
      <Card title={t.ssTitle} headingAs="h2">
        <p className="mb-2 text-sm text-muted">{t.ssLead}</p>
        {res.isPending && <p role="status" className="text-sm text-muted">{t.ssLoading}</p>}
        {res.isError && <p role="alert" className="text-sm text-muted">{t.ssError}</p>}
        {res.isSuccess && hits.length === 0 && <p role="status" className="text-sm text-muted">{t.ssNone}</p>}
        {hits.length > 0 && (
          <ul className="space-y-2">
            {hits.map((h) => (
              <li key={`${h.kind}-${h.ref}`} className="text-sm">
                <Link href={hitHref(h)} className="font-medium text-civic underline underline-offset-2">{h.title}</Link>
                <span className="text-muted"> · {kindLabel[h.kind]} · {fmtDate(h.created_at, lang)}</span>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </section>
  );
}
