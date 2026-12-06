"use client";
import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import QueryProvider from "@/components/QueryProvider";
import Badge from "@/components/ui/Badge";
import CapabilityLabel from "@/components/ui/CapabilityLabel";
import Card from "@/components/ui/Card";
import { useLang } from "@/components/ui/useLang";
import { useT } from "@/components/ui/useT";
import { fillNum, fmtDay } from "@/lib/format";
import { fetchQuestionsAbout, type About } from "@/lib/question-about-api";
import AskAboutLink from "./AskAboutLink";

/** On a project or budget page: the public questions about it and the office's latest public reply, plus the "ask about this" button. */
export default function QuestionsAbout(props: { about: About; label?: string }) {
  return <QueryProvider><Inner {...props} /></QueryProvider>;
}

function Inner({ about, label }: { about: About; label?: string }) {
  const t = useT();
  const lang = useLang();
  const q = useQuery({ queryKey: ["question-about", about.kind, about.ref], queryFn: () => fetchQuestionsAbout(about), retry: false });
  const rows = q.data ?? [];
  return (
    <Card as="section" title={t.qaListTitle} headingAs="h2">
      <p className="text-sm text-muted">{t.qaListLead}</p>
      {q.isError && <p role="alert" className="mt-2 text-sm">{t.acLoadFail}</p>}
      {q.isSuccess && rows.length === 0 && <p className="mt-2">{t.qaNone}</p>}
      {rows.length > 0 && (
        <ul className="mt-2 space-y-2">
          {rows.map((r) => (
            <li key={r.question_ref} className="rounded-xl border border-line/40 p-3">
              <p className="break-words font-semibold">{r.title}</p>
              <div className="mt-1 flex flex-wrap items-center gap-2">
                <Badge tone={r.last_office_reply ? "success" : "neutral"}>{r.last_office_reply ? t.pqAnswered : t.qaWaiting}</Badge>
                {r.is_sample && <CapabilityLabel status="sample" />}
              </div>
              {r.last_office_reply && r.last_office_reply_at && (
                <p className="mt-1 whitespace-pre-line break-words text-sm"><span className="font-medium">{fillNum(t.qaReply, { date: fmtDay(r.last_office_reply_at, lang) }, lang)}: </span>{r.last_office_reply}</p>
              )}
            </li>
          ))}
        </ul>
      )}
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <AskAboutLink about={about} label={label} />
        <Link href="/ask" className="inline-flex min-h-11 items-center text-civic underline">{t.qaMore}</Link>
      </div>
    </Card>
  );
}
