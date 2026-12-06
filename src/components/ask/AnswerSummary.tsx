"use client";
import { useQuery } from "@tanstack/react-query";
import CapabilityLabel from "@/components/ui/CapabilityLabel";
import { useLang } from "@/components/ui/useLang";
import { useT } from "@/components/ui/useT";
import { fetchAnswerSummary, summaryVisible } from "@/lib/answer-check-api";
import { fillNum, fmtDay } from "@/lib/format";

/** Area total of "did you get a real answer?": citizen-reported, with the number of replies and the date range, hidden under 10 replies. Shows nothing when nobody has answered. */
export default function AnswerSummary({ constituency }: { constituency: string }) {
  const t = useT();
  const lang = useLang();
  const q = useQuery({ queryKey: ["answer-summary", constituency], queryFn: () => fetchAnswerSummary(constituency), retry: false });
  if (q.isError) return <p role="alert" className="text-sm text-muted">{t.acLoadFail}</p>;
  if (!q.data) return null;
  const s = q.data;
  const visible = summaryVisible(s);
  return (
    <section aria-labelledby="ac-sum" className="space-y-1 rounded-xl border border-teal/40 bg-teal/5 p-3">
      <h3 id="ac-sum" className="font-semibold">{t.acSumTitle} {s.is_sample && <CapabilityLabel status="sample" />}</h3>
      <p className="text-sm text-muted">{t.acSumLead}</p>
      {visible
        ? <p>{fillNum(t.acSumLine, { n: s.replies!, yes: s.yes_count!, no: s.no_count!, notYet: s.not_yet_count!, from: fmtDay(s.first_at!, lang), to: fmtDay(s.last_at!, lang) }, lang)}</p>
        : <p className="text-sm">{t.acSumHidden}</p>}
      <p className="text-sm text-muted">{t.acSumNote}</p>
    </section>
  );
}
