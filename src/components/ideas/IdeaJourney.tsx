"use client";
import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { ST_ICON, ST_TONE } from "@/components/tracker/CommitmentsList";
import Badge from "@/components/ui/Badge";
import Card from "@/components/ui/Card";
import { useLang } from "@/components/ui/useLang";
import { useT } from "@/components/ui/useT";
import { fillNum, fmtDay } from "@/lib/format";
import { fetchIdeaJourney } from "@/lib/idea-journey-api";

/** Later steps of one idea: the office commitment (and the project it points to) that names this idea. Shows nothing when the commitments feature is off. */
export default function IdeaJourney({ refId }: { refId: string }) {
  const t = useT();
  const lang = useLang();
  const q = useQuery({ queryKey: ["idea-journey", refId], queryFn: () => fetchIdeaJourney(refId), retry: 1 });
  if (q.isPending) return <p role="status" className="text-sm text-muted">{t.jyLoading}</p>;
  if (q.isError) return <p role="alert" className="text-sm text-muted">{t.jyError}</p>;
  if (q.data.kind === "planned") return null;
  const list = q.data.commitments;
  return (
    <Card as="section" title={t.jyTitle} headingAs="h2">
      <p className="text-sm text-muted">{t.jyLead}</p>
      {list.length === 0 ? <p className="mt-2">{t.jyNone}</p> : (
        <ol className="mt-3 space-y-3">
          {list.map((c) => (
            <li key={c.ref} className="rounded-xl border border-line/40 p-3">
              <p className="text-sm text-muted">{t.jyStepCommit}</p>
              <p className="break-words font-semibold">{c.title}</p>
              <div className="mt-1 flex flex-wrap items-center gap-2">
                <Badge tone={ST_TONE[c.status]} icon={ST_ICON[c.status]}>{t[`tkSt_${c.status}` as "tkSt_planned"]}</Badge>
                <span className="text-sm text-muted">{c.due_date ? `${fillNum(t.jyDue, { date: fmtDay(c.due_date, lang) }, lang)} · ` : ""}{fillNum(t.jyUpdated, { date: fmtDay(c.updated_at, lang) }, lang)}</span>
              </div>
              <ul className="mt-1">
                <li><Link href={`/commitments/${encodeURIComponent(c.ref)}`} className="inline-flex min-h-11 items-center text-civic underline">{t.jyOpenCommit}</Link></li>
                {c.project_ref && <li><Link href={`/projects/${encodeURIComponent(c.project_ref)}`} className="inline-flex min-h-11 items-center text-civic underline">{fillNum(t.jyProjectRef, { ref: c.project_ref }, lang)}</Link></li>}
              </ul>
            </li>
          ))}
        </ol>
      )}
      <p className="mt-3 text-sm text-muted">{t.jyNoteOther}</p>
    </Card>
  );
}
