"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Button from "@/components/ui/Button";
import { useToast } from "@/components/ui/Toast";
import { useT } from "@/components/ui/useT";
import { fetchMyAnswer, sendAnswer, type AnswerValue } from "@/lib/answer-check-api";
import { fillNum } from "@/lib/format";
import { useLang } from "@/components/ui/useLang";

const OPTIONS: { v: AnswerValue; key: "acYes" | "acNo" | "acNotYet" }[] = [{ v: "yes", key: "acYes" }, { v: "no", key: "acNo" }, { v: "not_yet", key: "acNotYet" }];

/** After the office wrote back: did the asker get a real answer? Private to the asker; the area total is shown elsewhere with a minimum of 10. */
export default function AnswerCheck({ refId }: { refId: string }) {
  const t = useT();
  const lang = useLang();
  const toast = useToast();
  const qc = useQueryClient();
  const mine = useQuery({ queryKey: ["answer-check", refId], queryFn: () => fetchMyAnswer(refId), retry: false });
  const send = useMutation({
    mutationFn: (a: AnswerValue) => sendAnswer(refId, a),
    onSuccess: () => { toast("success", t.acSaved); void qc.invalidateQueries({ queryKey: ["answer-check", refId] }); },
    onError: () => toast("error", t.acFail),
  });
  const label = (v: AnswerValue) => t[OPTIONS.find((o) => o.v === v)!.key];
  return (
    <section aria-labelledby={`ac-${refId}`} className="space-y-2 rounded-xl border border-civic/30 bg-civic/5 p-3">
      <h3 id={`ac-${refId}`} className="font-semibold">{t.acTitle}</h3>
      <p className="text-sm text-muted">{t.acLead}</p>
      <div role="group" aria-labelledby={`ac-${refId}`} className="flex flex-wrap gap-2">
        {OPTIONS.map((o) => (
          <Button key={o.v} variant={mine.data === o.v ? "primary" : "secondary"} aria-pressed={mine.data === o.v} loading={send.isPending && send.variables === o.v} onClick={() => send.mutate(o.v)}>{t[o.key]}</Button>
        ))}
      </div>
      {mine.data && <p className="text-sm" aria-live="polite">{fillNum(t.acMine, { answer: label(mine.data) }, lang)}</p>}
    </section>
  );
}
