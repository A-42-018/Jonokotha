"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useState } from "react";
import QueryProvider from "@/components/QueryProvider";
import Badge from "@/components/ui/Badge";
import Button from "@/components/ui/Button";
import { Checkbox } from "@/components/ui/Choice";
import Dialog from "@/components/ui/Dialog";
import Input from "@/components/ui/Input";
import Select from "@/components/ui/Select";
import Textarea from "@/components/ui/Textarea";
import { useToast } from "@/components/ui/Toast";
import { useLang } from "@/components/ui/useLang";
import { useT } from "@/components/ui/useT";
import { fmtDay } from "@/lib/format";
import { fetchIssueMedia, isVideo, type PublicPhoto } from "@/lib/report-api";
import { fetchOfficeWork, isOverdue, OPEN_STAGES, returnWork, sendWorkOrder, stageLabel, verifyWork, workError, type OfficeWork, type WorkOrder } from "@/lib/work-orders-api";
import Boundary from "../ws/Boundary";

/**
 * The MP office's side of a work order on the case page: send it to an engineer office, follow it, and check the finished
 * work (before and after photos) before the report may show "Solved". Every action is one audited database call; the database
 * refuses anyone who may not do it, so what is shown here is only a convenience.
 */
export default function WorkOrderPanel({ cref, settled }: { cref: string; settled: boolean }) {
  return <QueryProvider><Inner cref={cref} settled={settled} /></QueryProvider>;
}

function Inner({ cref, settled }: { cref: string; settled: boolean }) {
  const t = useT();
  const q = useQuery({ queryKey: ["office-work", cref], queryFn: () => fetchOfficeWork(cref), retry: false });
  return (
    <section aria-labelledby="wko-h" className="space-y-3 jk-card p-4">
      <h2 id="wko-h" className="font-semibold text-slate-700">{t.wkoTitle}</h2>
      <Boundary q={q} emptyTitle={t.wkoNone}>{(d) => <Body cref={cref} d={d} settled={settled} />}</Boundary>
    </section>
  );
}

function Body({ cref, d, settled }: { cref: string; d: OfficeWork; settled: boolean }) {
  const t = useT();
  const current = d.orders.find((o) => OPEN_STAGES.includes(o.stage));
  const earlier = d.orders.filter((o) => o !== current);
  return (
    <div className="space-y-4">
      {current ? (
        <>
          <Summary o={current} />
          {current.stage === "done" && <Check cref={cref} o={current} />}
        </>
      ) : !settled && (d.offices.length ? <Send cref={cref} d={d} /> : <p className="text-sm text-muted">{t.wkoNone}</p>)}
      {earlier.length > 0 && (
        <div className="space-y-2 border-t border-line pt-3">
          <h3 className="text-sm font-medium">{t.wkoEarlier}</h3>
          <ul className="space-y-2">{earlier.map((o) => <li key={o.referral_id}><Summary o={o} /></li>)}</ul>
        </div>
      )}
    </div>
  );
}

function Summary({ o }: { o: WorkOrder }) {
  const t = useT();
  const lang = useLang();
  return (
    <div className="space-y-1 text-sm">
      <p className="flex flex-wrap items-center gap-2">
        <span className="font-medium">{o.issue_agency_referrals?.agency_name}</span>
        <Badge tone={o.stage === "verified" ? "success" : o.stage === "declined" || o.stage === "returned" ? "warning" : "info"}>{stageLabel(t, o.stage)}</Badge>
        {isOverdue(o) && <Badge tone="warning">{t.wkOverdue}</Badge>}
      </p>
      {o.due_date && <p className="text-muted">{t.wkoDueOn}: {fmtDay(o.due_date, lang)}</p>}
      {o.scheduled_date && <p className="text-muted">{t.wkoPlanned}: {fmtDay(o.scheduled_date, lang)}</p>}
      {o.instructions && <p><span className="text-muted">{t.wkoYourNote}:</span> <span className="whitespace-pre-wrap break-words">{o.instructions}</span></p>}
      {o.completion_note && <p><span className="text-muted">{t.wkoEngineerNote}:</span> <span className="whitespace-pre-wrap break-words">{o.completion_note}</span></p>}
      {o.return_reason && <p><span className="text-muted">{t.wkoReason}:</span> <span className="whitespace-pre-wrap break-words">{o.return_reason}</span></p>}
    </div>
  );
}

/** After any change: reload the order, the photos and the server-rendered status above. */
function useWorkAction<V>(cref: string, fn: (v: V) => Promise<unknown>, onDone?: () => void) {
  const t = useT();
  const toast = useToast();
  const qc = useQueryClient();
  const router = useRouter();
  return useMutation({
    mutationFn: fn,
    onSuccess: () => {
      toast("success", t.wkSaved);
      onDone?.();
      void qc.invalidateQueries({ queryKey: ["office-work", cref] });
      void qc.invalidateQueries({ queryKey: ["issue-media", cref] });
      router.refresh();
    },
    onError: (e) => toast("error", workError(t, e)),
  });
}

function Send({ cref, d }: { cref: string; d: OfficeWork }) {
  const t = useT();
  const lang = useLang();
  // The office whose categories include this report's category is pre-selected; the person still confirms.
  const [agency, setAgency] = useState(() => (d.offices.find((o) => o.categories.includes(d.category)) ?? (d.offices.length === 1 ? d.offices[0] : undefined))?.id ?? "");
  const [instructions, setInstructions] = useState("");
  const [due, setDue] = useState("");
  const [pub, setPub] = useState(true);
  const [share, setShare] = useState(true);
  const [ask, setAsk] = useState(false);
  const [err, setErr] = useState("");
  const m = useWorkAction(cref, () => sendWorkOrder(cref, { agency_id: agency, instructions: instructions.trim() || undefined, due_date: due || undefined, public: pub, share_photos: share }), () => setAsk(false));
  return (
    <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); if (!agency) { setErr(t.wkoChoose); return; } setErr(""); setAsk(true); }}>
      <h3 className="font-medium">{t.wkoSendTitle}</h3>
      <Select label={t.wkoOffice} placeholder={t.wkoChoose} value={agency} onChange={(e) => setAgency(e.target.value)} error={err || undefined}
        options={d.offices.map((o) => ({ value: o.id, label: lang === "bn" ? o.name_bn : o.name_en }))} />
      <Textarea label={t.wkoInstructions} value={instructions} onChange={(e) => setInstructions(e.target.value)} rows={3} maxLength={1000} optional />
      <Input label={t.wkoDue} type="date" value={due} onChange={(e) => setDue(e.target.value)} min={new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Dhaka" }).format(new Date())} optional />
      <Checkbox label={t.wkoPublic} checked={pub} onChange={(e) => setPub(e.target.checked)} />
      <Checkbox label={t.wkoShare} hint={t.wkoShareHint} checked={share} onChange={(e) => setShare(e.target.checked)} />
      <Button type="submit" disabled={m.isPending}>{t.wkoSend}</Button>
      <Dialog open={ask} onClose={() => !m.isPending && setAsk(false)} busy={m.isPending} title={t.wkoSendConfirm} description={t.wkoSendConfirmBody}
        actions={<><Button variant="ghost" disabled={m.isPending} onClick={() => setAsk(false)}>{t.wkCancel}</Button><Button loading={m.isPending} onClick={() => m.mutate(undefined)}>{t.wkoSend}</Button></>} />
    </form>
  );
}

function Shot({ m, alt }: { m: PublicPhoto; alt: string }) {
  // eslint-disable-next-line @next/next/no-img-element
  return m.url ? <img src={m.url} alt={m.caption || alt} loading="lazy" className="h-40 w-full rounded-lg border border-line object-cover" /> : <div className="h-40 w-full rounded-lg border border-line bg-slate-100" role="img" aria-label={alt} />;
}

function Check({ cref, o }: { cref: string; o: WorkOrder }) {
  const t = useT();
  const q = useQuery({ queryKey: ["issue-media", cref, "office"], queryFn: () => fetchIssueMedia(cref) });
  const photos = (q.data ?? []).filter((m): m is PublicPhoto => !isVideo(m));
  const before = photos.filter((m) => !m.phase || m.phase === "report");
  const after = photos.filter((m) => m.phase === "completion" || m.phase === "progress");
  const [picked, setPicked] = useState<Record<string, boolean>>({});
  const chosen = after.filter((m) => picked[m.id] ?? m.phase === "completion").map((m) => m.id);
  const [note, setNote] = useState(o.completion_note ?? "");
  const [reason, setReason] = useState("");
  const [noteErr, setNoteErr] = useState("");
  const [reasonErr, setReasonErr] = useState("");
  const [ask, setAsk] = useState(false);
  const verify = useWorkAction(cref, () => verifyWork(o.referral_id, note, chosen), () => setAsk(false));
  const back = useWorkAction(cref, () => returnWork(o.referral_id, reason), () => setReason(""));
  return (
    <div className="space-y-4 border-t border-line pt-3">
      <h3 className="font-medium">{t.wkoCheckTitle}</h3>
      <div className="space-y-2">
        <h4 className="text-sm font-medium">{t.wkoBefore}</h4>
        {before.length ? <ul className="grid gap-2 sm:grid-cols-2">{before.map((m) => <li key={m.id}><Shot m={m} alt={t.wkoBefore} /></li>)}</ul> : <p className="text-sm text-muted">{t.wkoNoBefore}</p>}
      </div>
      <div className="space-y-2">
        <h4 className="text-sm font-medium">{t.wkoAfter}</h4>
        <ul className="grid gap-2 sm:grid-cols-2">
          {after.map((m) => (
            <li key={m.id} className="space-y-1">
              <Shot m={m} alt={t.wkoAfter} />
              <Checkbox label={t.wkoPick} checked={picked[m.id] ?? m.phase === "completion"} onChange={(e) => setPicked((s) => ({ ...s, [m.id]: e.target.checked }))} />
            </li>
          ))}
        </ul>
      </div>
      <form className="space-y-2" onSubmit={(e) => { e.preventDefault(); if (note.trim().length < 5) { setNoteErr(t.wkShort); return; } if (!chosen.length) { setNoteErr(t.wkoPickOne); return; } setNoteErr(""); setAsk(true); }}>
        <Textarea label={t.wkoResolution} value={note} onChange={(e) => setNote(e.target.value)} rows={3} maxLength={1000} error={noteErr || undefined} />
        <Button type="submit" variant="success" disabled={verify.isPending}>{t.wkoVerify}</Button>
        <Dialog open={ask} onClose={() => !verify.isPending && setAsk(false)} busy={verify.isPending} title={t.wkoVerifyConfirm} description={t.wkoVerifyConfirmBody}
          actions={<><Button variant="ghost" disabled={verify.isPending} onClick={() => setAsk(false)}>{t.wkCancel}</Button><Button variant="success" loading={verify.isPending} onClick={() => verify.mutate(undefined)}>{t.wkoVerify}</Button></>} />
      </form>
      <form className="space-y-2" onSubmit={(e) => { e.preventDefault(); if (reason.trim().length < 5) { setReasonErr(t.wkShort); return; } setReasonErr(""); back.mutate(undefined); }}>
        <h4 className="text-sm font-medium">{t.wkoReturnTitle}</h4>
        <Textarea label={t.wkoReturnReason} value={reason} onChange={(e) => setReason(e.target.value)} rows={2} maxLength={500} error={reasonErr || undefined} />
        <Button type="submit" variant="secondary" disabled={back.isPending}>{t.wkoReturn}</Button>
      </form>
    </div>
  );
}
