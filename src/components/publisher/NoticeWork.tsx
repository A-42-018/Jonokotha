"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useState } from "react";
import AsyncBlock from "@/components/ui/AsyncBlock";
import Button from "@/components/ui/Button";
import ConfirmAction from "@/components/ui/ConfirmAction";
import Input from "@/components/ui/Input";
import Textarea from "@/components/ui/Textarea";
import { useToast } from "@/components/ui/Toast";
import { useT } from "@/components/ui/useT";
import type { GovMembershipView } from "@/lib/gov-members";
import { FIELD_MAX } from "@/lib/notice-rules";
import { addLink, addUpload, fetchOne, formOf, formProblems, removeAttachment, stepsFor, takeStep, type PubDetail, type Step } from "@/lib/publisher";
import Composer from "./Composer";
import Membership from "./Membership";
import { useStepFail } from "./useStepFail";

/** One notice of the person's office: change it while it is a draft, and take the steps their role allows. */
export default function NoticeWork({ noticeRef }: { noticeRef: string }) {
  return <Membership>{(m) => <Loaded noticeRef={noticeRef} memberships={m} />}</Membership>;
}

function Loaded({ noticeRef, memberships }: { noticeRef: string; memberships: GovMembershipView[] }) {
  const t = useT();
  const one = useQuery({ queryKey: ["pub-one", noticeRef], queryFn: () => fetchOne(noticeRef) });
  return (
    <AsyncBlock pending={one.isPending} error={one.error} onRetry={() => void one.refetch()} errorText={t.gpbError}>
      {one.data ? <Work key={one.data.notice.updated_at} d={one.data} memberships={memberships} /> : <p className="text-muted">{t.gpbEmpty}</p>}
    </AsyncBlock>
  );
}

function Work({ d, memberships }: { d: PubDetail; memberships: GovMembershipView[] }) {
  const t = useT();
  const toast = useToast();
  const fail = useStepFail();
  const qc = useQueryClient();
  const router = useRouter();
  const n = d.notice;
  const mine = memberships.filter((m) => m.body.id === n.issuer_body_id);
  const steps = stepsFor(n.status, mine.flatMap((m) => m.actions));
  const [note, setNote] = useState("");
  const refresh = () => { void qc.invalidateQueries({ queryKey: ["pub-one", n.ref] }); void qc.invalidateQueries({ queryKey: ["pub-notices"] }); };
  const act = useMutation({
    mutationFn: (v: { step: Step; body?: Record<string, unknown> }) => takeStep(n.ref, v.step, v.body),
    onSuccess: (r, v) => { toast("success", t.gpbDone); if (v.step === "correct") router.push(`/publish/${r.ref}`); refresh(); },
    onError: fail,
  });
  const run = (step: Step, body?: Record<string, unknown>) => act.mutateAsync({ step, body }).then(() => undefined, () => undefined);
  const status = (["draft", "submitted", "published", "withdrawn"] as const).find((s) => s === n.status);
  const incomplete = formProblems({ ...formOf(n), scope: "national" }, [], [], true).filter((p) => p === "title_bn" || p === "summary_bn");

  return (
    <div className="space-y-4">
      <p className="font-medium">{n.ref} · {t.gpbStatus}: {status ? t[`gpbStatus_${status}`] : n.status}</p>
      {n.review_note && n.status === "draft" && <p role="note">{t.gpbReviewNote} {n.review_note}</p>}
      {steps.includes("edit")
        ? <Composer memberships={mine} draft={{ ref: n.ref, form: formOf(n) }} onSaved={refresh} />
        : (
          <article className="space-y-2">
            <h2 className="jk-h2">{n.title_bn ?? n.title_en ?? t.gpbNoTitle}</h2>
            <p className="whitespace-pre-line">{n.summary_bn}</p>
            {n.body_bn && <p className="whitespace-pre-line">{n.body_bn}</p>}
          </article>
        )}
      <Files d={d} editable={steps.includes("edit")} onChange={refresh} />
      {steps.some((s) => s === "return" || s === "withdraw" || s === "correct") && (
        <Textarea label={t.gpbNote} hint={t.gpbNoteHint} rows={2} value={note} onChange={(e) => setNote(e.target.value)} maxLength={FIELD_MAX.note} />
      )}
      <div className="flex flex-wrap gap-3">
        {steps.includes("submit") && <Button disabled={incomplete.length > 0} loading={act.isPending} onClick={() => void run("submit")}>{t.gpbSubmit}</Button>}
        {steps.includes("publish") && <ConfirmAction label={t.gpbPublish} body={t.gpbPublishBody} loading={act.isPending} onConfirm={() => run("publish")} />}
        {steps.includes("return") && <Button variant="secondary" disabled={note.trim().length < 5} loading={act.isPending} onClick={() => void run("return", { note: note.trim() })}>{t.gpbReturn}</Button>}
        {steps.includes("correct") && <Button variant="secondary" disabled={note.trim().length < 5} loading={act.isPending} onClick={() => void run("correct", { note: note.trim() })}>{t.gpbCorrect}</Button>}
        {steps.includes("withdraw") && <ConfirmAction label={t.gpbWithdraw} variant="danger" body={t.gpbWithdrawBody} disabled={note.trim().length < 10} loading={act.isPending} onConfirm={() => run("withdraw", { reason: note.trim() })} />}
      </div>
    </div>
  );
}

function Files({ d, editable, onChange }: { d: PubDetail; editable: boolean; onChange: () => void }) {
  const t = useT();
  const fail = useStepFail();
  const [url, setUrl] = useState("");
  const op = useMutation({ mutationFn: (job: () => Promise<unknown>) => job(), onSuccess: () => { setUrl(""); onChange(); }, onError: fail });
  if (!editable && d.files.length === 0) return null;
  return (
    <section aria-label={t.gpbFiles} className="space-y-2">
      <h2 className="jk-h3">{t.gpbFiles}</h2>
      <ul>
        {d.files.map((x, i) => (
          <li key={x.id} className="flex flex-wrap items-center gap-3">
            <span className="min-w-0 break-all">{x.title ?? x.url ?? `${t.gpbFiles} ${i + 1}`}</span>
            {editable && <Button variant="ghost" onClick={() => op.mutate(() => removeAttachment(d.notice.ref, x.id))}>{t.gpbRemove}</Button>}
          </li>
        ))}
      </ul>
      {editable && (
        <>
          <label className="block"><span className="mb-1 block text-sm font-medium">{t.gpbFileUpload}</span>
            <input type="file" accept="application/pdf,image/jpeg,image/png" className="min-h-11"
              onChange={(e) => { const file = e.target.files?.[0]; if (file) op.mutate(() => addUpload(d.notice.ref, file)); e.target.value = ""; }} />
          </label>
          <Input label={t.gpbLinkUrl} type="url" value={url} onChange={(e) => setUrl(e.target.value)} maxLength={FIELD_MAX.url} />
          <Button variant="secondary" disabled={!url.startsWith("https://")} loading={op.isPending} onClick={() => op.mutate(() => addLink(d.notice.ref, url.trim(), ""))}>{t.gpbLinkAdd}</Button>
        </>
      )}
    </section>
  );
}
