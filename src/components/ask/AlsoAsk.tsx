"use client";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import Button from "@/components/ui/Button";
import { useToast } from "@/components/ui/Toast";
import { useLang } from "@/components/ui/useLang";
import { useT } from "@/components/ui/useT";
import { fillNum } from "@/lib/format";
import { setQuestionSupport, supportProblem, type QuestionSupport } from "@/lib/question-support-api";

/** "I also ask this" on one public question: a button and a count (hidden under 5 people, shown as "a few"). Nobody sees who joined. */
export default function AlsoAsk({ refId, constituency, signedIn, info }: { refId: string; constituency: string; signedIn: boolean; info?: QuestionSupport }) {
  const t = useT();
  const lang = useLang();
  const toast = useToast();
  const qc = useQueryClient();
  const mine = !!info?.mine;
  const m = useMutation({
    mutationFn: (on: boolean) => setQuestionSupport(refId, on),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ["question-supports", constituency] }),
    onError: (e) => { const p = supportProblem(e); toast("error", p === "own" ? t.iaOwn : p === "closed" ? t.iaClosed : p === "limit" ? t.iaLimit : t.iaFail); },
  });
  const count = typeof info?.support_count === "number" ? fillNum(t.iaCount, { n: info.support_count }, lang) : info?.has_supporters ? t.iaFew : null;
  return (
    <div className="flex flex-wrap items-center gap-2">
      {signedIn
        ? <Button variant={mine ? "success" : "secondary"} aria-pressed={mine} className="!rounded-full" loading={m.isPending} onClick={() => m.mutate(!mine)}>{mine ? t.iaAsked : t.iaAsk}</Button>
        : <Link href={`/login?need=1&next=${encodeURIComponent("/ask")}`} className="inline-flex min-h-11 items-center text-civic underline">{t.iaSignIn}</Link>}
      {count && <span className="text-sm text-muted">{count}</span>}
    </div>
  );
}
