"use client";
import { useQuery } from "@tanstack/react-query";
import QueryProvider from "@/components/QueryProvider";
import Badge from "@/components/ui/Badge";
import CapabilityLabel from "@/components/ui/CapabilityLabel";
import { useT } from "@/components/ui/useT";
import { fetchQuestionsAbout, type QuestionAbout } from "@/lib/question-about-api";
import { fetchQuestionSupports, type QuestionSupport } from "@/lib/question-support-api";
import AlsoAsk from "./AlsoAsk";
import AskAboutLink from "./AskAboutLink";

export const REFRESH_MS = 15_000;

/** Unanswered first, then by how many people also ask it. Counts under five are not told, so those rank just above none. */
export function liveOrder(rows: QuestionAbout[], supports: Map<string, QuestionSupport>): QuestionAbout[] {
  const weight = (r: QuestionAbout) => { const s = supports.get(r.question_ref); return s?.support_count ?? (s?.has_supporters ? 1 : 0); };
  return [...rows].sort((a, b) => Number(!!a.last_office_reply) - Number(!!b.last_office_reply) || weight(b) - weight(a) || a.created_at.localeCompare(b.created_at));
}

type Props = { eventRef: string; title: string; constituency: string; signedIn: boolean };
export default function LiveQuestions(props: Props) {
  return <QueryProvider><Inner {...props} /></QueryProvider>;
}

function Inner({ eventRef, title, constituency, signedIn }: Props) {
  const t = useT();
  const about = { kind: "event" as const, ref: eventRef };
  const q = useQuery({ queryKey: ["question-about", "event", eventRef], queryFn: () => fetchQuestionsAbout(about), retry: false, refetchInterval: REFRESH_MS });
  const sup = useQuery({ queryKey: ["question-supports", constituency, signedIn], queryFn: () => fetchQuestionSupports(constituency), retry: false, refetchInterval: REFRESH_MS });
  const supports = new Map((sup.data ?? []).map((s) => [s.ref, s]));
  const rows = liveOrder(q.data ?? [], supports);
  return (
    <div className="space-y-3">
      <p className="text-muted">{t.lqLead}</p>
      <AskAboutLink about={about} label={title} />
      {q.isError && <p role="alert">{t.acLoadFail}</p>}
      {q.isSuccess && rows.length === 0 && <p>{t.lqNone}</p>}
      <ol className="space-y-3">
        {rows.map((r) => (
          <li key={r.question_ref} className="jk-card space-y-2 rounded-2xl p-4">
            <p className="break-words text-lg font-semibold">{r.title}</p>
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone={r.last_office_reply ? "success" : "neutral"}>{r.last_office_reply ? t.pqAnswered : t.qaWaiting}</Badge>
              {r.is_sample && <CapabilityLabel status="sample" />}
            </div>
            {r.last_office_reply && <p className="whitespace-pre-line break-words">{r.last_office_reply}</p>}
            {!r.last_office_reply && <AlsoAsk refId={r.question_ref} constituency={constituency} signedIn={signedIn} info={supports.get(r.question_ref)} />}
          </li>
        ))}
      </ol>
    </div>
  );
}
