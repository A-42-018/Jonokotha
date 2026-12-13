"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useState } from "react";
import QueryProvider from "@/components/QueryProvider";
import Badge from "@/components/ui/Badge";
import Button from "@/components/ui/Button";
import { Checkbox } from "@/components/ui/Choice";
import Dialog from "@/components/ui/Dialog";
import Input from "@/components/ui/Input";
import Textarea from "@/components/ui/Textarea";
import { useToast } from "@/components/ui/Toast";
import { useFeature } from "@/components/ui/useFeature";
import { useLang } from "@/components/ui/useLang";
import { useT } from "@/components/ui/useT";
import { fmtDate } from "@/lib/format";
import { noteTooShort } from "@/lib/liaison-api";
import { EVIDENCE_MIN, fetchLiaisonCases, liaisonAcknowledge, liaisonClose, liaisonReference, liaisonUpdate, type LiaisonCase } from "@/lib/office-screens-api";
import Boundary, { saveError } from "./Boundary";

/**
 * Cases referred to the liaison's agency (GET /liaison/cases: only the safe columns, no reporter, no internal notes).
 * Four actions, each one audited call to the database: confirm receipt, write an update, give the agency's own number or link, close with evidence.
 * Only the agency liaison of that referral can do them; the database refuses everyone else. Closing the agency's task never resolves the issue: the office decides that.
 */
export default function LiaisonPanel() {
  return <QueryProvider><Inner /></QueryProvider>;
}

function Inner() {
  const t = useT();
  const q = useQuery({ queryKey: ["liaison-cases"], queryFn: fetchLiaisonCases, retry: false });
  const work = useFeature("work_orders");
  return (
    <div className="space-y-4">
      {/* An engineer office works from its own screen: work orders with stages and photos (migration 0320). */}
      {work && <Link href="/engineer" className="inline-flex min-h-11 items-center font-medium text-civic underline">{t.wkeTitle}: {t.wkeLead}</Link>}
      <p role="note" className="rounded-2xl border border-line bg-slate-50 p-3 text-sm">{t.lsNotOfficial}</p>
      <Boundary q={q} isEmpty={(d) => d.length === 0} emptyTitle={t.l15NoCases}>
        {(rows) => <ul className="space-y-3">{rows.map((r) => <li key={r.referral_id}><Item r={r} /></li>)}</ul>}
      </Boundary>
    </div>
  );
}

function Item({ r }: { r: LiaisonCase }) {
  const t = useT();
  const lang = useLang();
  const [open, setOpen] = useState(false);
  const closed = r.task_status === "closed";
  return (
    <article className="space-y-2 rounded-2xl border border-line bg-white p-4">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-sm text-muted">{t.owColRef}: <span dir="ltr">{r.ref}</span></span>
        <Badge tone={closed ? "success" : r.task_status === "open" ? "warning" : "info"}>{t[`l15Task_${r.task_status}` as const]}</Badge>
        {r.forwarded_at && <span className="text-sm text-muted">{t.l15Forwarded}: {fmtDate(r.forwarded_at, lang)}</span>}
      </div>
      <h2 className="jk-h2">{r.title}</h2>
      {r.area && <p className="text-sm text-muted">{t.l15Area}: {r.area}</p>}
      <p className="text-sm">{r.description}</p>
      {r.external_reference && <p className="text-sm">{t.rfOfficeRef} <span dir="ltr">{r.external_reference}</span></p>}
      {closed && r.closure_evidence && <p className="text-sm">{t.l15EvidenceShown}: {r.closure_evidence}</p>}
      <div className="flex flex-wrap gap-2">
        <Button variant="secondary" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? t.lsCloseDetail : t.lsOpenDetail}<span className="sr-only">: {r.title}</span></Button>
        <Link href={`/office/${encodeURIComponent(r.ref)}`} className="inline-flex min-h-11 items-center text-civic underline">{t.lsOpenCase}<span className="sr-only">: {r.title}</span></Link>
      </div>
      {open && (
        <div className="space-y-4 border-t border-line pt-3">
          {!closed && <Acknowledge r={r} />}
          {r.acknowledged_at && <p className="text-sm text-muted">{t.l15AckDone}: {fmtDate(r.acknowledged_at, lang)}</p>}
          {!closed && <Reference r={r} />}
          {!closed && <Note r={r} />}
          {!closed && <Close r={r} />}
          {closed && <p className="text-sm font-medium">{t.l15Closed}</p>}
        </div>
      )}
    </article>
  );
}

/** One mutation with the shared toast handling; refreshes the list afterwards. */
function useAction<V>(fn: (v: V) => Promise<unknown>, onDone?: () => void) {
  const t = useT();
  const toast = useToast();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: () => { toast("success", t.owSaved); void qc.invalidateQueries({ queryKey: ["liaison-cases"] }); onDone?.(); },
    onError: (e) => toast("error", saveError(t, e)),
  });
}

function Acknowledge({ r }: { r: LiaisonCase }) {
  const t = useT();
  const m = useAction(() => liaisonAcknowledge(r.referral_id));
  if (r.task_status !== "open") return null;
  return (
    <section aria-label={t.l15Ack} className="space-y-1">
      <Button disabled={m.isPending} onClick={() => m.mutate(undefined)}>{t.l15Ack}<span className="sr-only">: {r.title}</span></Button>
      <p className="text-sm text-muted">{t.l15AckHint}</p>
    </section>
  );
}

function Reference({ r }: { r: LiaisonCase }) {
  const t = useT();
  const [num, setNum] = useState(r.external_reference ?? "");
  const [chan, setChan] = useState(r.contact_channel ?? "");
  const [err, setErr] = useState("");
  const m = useAction(() => liaisonReference(r.referral_id, num, chan));
  return (
    <form className="space-y-2" onSubmit={(e) => { e.preventDefault(); if (!num.trim() && !chan.trim()) { setErr(t.l15RefNeeded); return; } setErr(""); m.mutate(undefined); }}>
      <h3 className="font-medium">{t.l15RefTitle}</h3>
      <Input label={t.l15RefNumber} dir="ltr" value={num} onChange={(e) => setNum(e.target.value)} maxLength={100} optional error={err || undefined} />
      <Input label={t.l15RefChannel} value={chan} onChange={(e) => setChan(e.target.value)} maxLength={300} optional />
      <p className="text-sm text-muted">{t.l15RefNote}</p>
      <Button type="submit" variant="secondary" disabled={m.isPending}>{t.l15RefSave}</Button>
    </form>
  );
}

function Note({ r }: { r: LiaisonCase }) {
  const t = useT();
  const [text, setText] = useState("");
  const [pub, setPub] = useState(false);
  const [err, setErr] = useState("");
  const m = useAction(() => liaisonUpdate(r.referral_id, text, pub), () => { setText(""); setPub(false); });
  return (
    <form className="space-y-2" onSubmit={(e) => { e.preventDefault(); if (noteTooShort(text)) { setErr(t.lsNoteShort); return; } setErr(""); m.mutate(undefined); }}>
      <h3 className="font-medium">{t.lsNoteTitle}</h3>
      <Textarea label={t.lsNote} value={text} onChange={(e) => setText(e.target.value)} rows={3} maxLength={1000} error={err || undefined} />
      <Checkbox label={t.lsNotePublic} hint={t.lsNotePublicHint} checked={pub} onChange={(e) => setPub(e.target.checked)} />
      {pub && <p className="text-sm text-muted">{t.owPublicWarn}</p>}
      <Button type="submit" disabled={m.isPending}>{t.lsNoteSend}</Button>
    </form>
  );
}

function Close({ r }: { r: LiaisonCase }) {
  const t = useT();
  const [evidence, setEvidence] = useState("");
  const [note, setNote] = useState("");
  const [err, setErr] = useState("");
  const [ask, setAsk] = useState(false);
  const m = useAction(() => liaisonClose(r.referral_id, evidence, note), () => setAsk(false));
  return (
    <form className="space-y-2" onSubmit={(e) => { e.preventDefault(); if (evidence.trim().length < EVIDENCE_MIN) { setErr(t.l15CloseShort); return; } setErr(""); setAsk(true); }}>
      <h3 className="font-medium">{t.l15CloseTitle}</h3>
      <Textarea label={t.l15CloseEvidence} value={evidence} onChange={(e) => setEvidence(e.target.value)} rows={2} maxLength={500} error={err || undefined} />
      <Textarea label={t.l15CloseNote} value={note} onChange={(e) => setNote(e.target.value)} rows={2} maxLength={500} optional />
      <Button type="submit" variant="secondary" disabled={m.isPending}>{t.l15CloseButton}</Button>
      <Dialog open={ask} onClose={() => !m.isPending && setAsk(false)} busy={m.isPending} title={t.l15CloseConfirmTitle} description={t.l15CloseConfirmBody}
        actions={<><Button variant="ghost" disabled={m.isPending} onClick={() => setAsk(false)}>{t.cpCancel}</Button><Button loading={m.isPending} onClick={() => m.mutate(undefined)}>{t.l15CloseButton}</Button></>} />
    </form>
  );
}
