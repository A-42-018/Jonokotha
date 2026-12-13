"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useState } from "react";
import IssueMiniMap from "@/components/issue/IssueMiniMap";
import QueryProvider from "@/components/QueryProvider";
import Badge from "@/components/ui/Badge";
import Button, { buttonClass } from "@/components/ui/Button";
import Dialog from "@/components/ui/Dialog";
import EmptyState from "@/components/ui/EmptyState";
import Input from "@/components/ui/Input";
import Tabs from "@/components/ui/Tabs";
import Textarea from "@/components/ui/Textarea";
import { useToast } from "@/components/ui/Toast";
import { useLang } from "@/components/ui/useLang";
import { useT } from "@/components/ui/useT";
import { fmtDay, fmtNum } from "@/lib/format";
import { addWorkPhoto, declineWork, fetchEngineerOrders, fetchWorkPhotos, isOverdue, removeWorkPhoto, setWorkStage, stageLabel, submitWork, workError, type EngineerOrder, type WorkStage } from "@/lib/work-orders-api";
import Boundary from "../ws/Boundary";

/**
 * The engineer office's screen, made for a phone in the field. It reads only work_mine() (report text, area, instructions,
 * the exact spot while the order is open; never the reporter) and every button is one audited database call. Finishing here
 * does not show the problem as solved: the MP office checks the photos first.
 */
export default function EngineerBoard({ orderId }: { orderId?: string }) {
  return <QueryProvider><Inner orderId={orderId} /></QueryProvider>;
}

const GROUPS = ["new", "active", "returned", "waiting", "done"] as const;
const groupOf = (s: WorkStage): (typeof GROUPS)[number] =>
  s === "sent" ? "new" : s === "returned" ? "returned" : s === "done" ? "waiting" : s === "accepted" || s === "inspected" || s === "scheduled" || s === "in_progress" ? "active" : "done";
const tone = (s: WorkStage) => (s === "verified" ? "success" : s === "returned" || s === "declined" || s === "sent" ? "warning" : "info");

function Inner({ orderId }: { orderId?: string }) {
  const t = useT();
  const q = useQuery({ queryKey: ["engineer-orders"], queryFn: fetchEngineerOrders, retry: false });
  return (
    <Boundary q={q} emptyTitle={t.wkeEmpty}>
      {(orders) => {
        const one = orderId ? orders.find((o) => o.referral_id === orderId) : undefined;
        return one ? <Detail o={one} /> : <List orders={orders} />;
      }}
    </Boundary>
  );
}

function List({ orders }: { orders: EngineerOrder[] }) {
  const t = useT();
  const lang = useLang();
  const labels = t as unknown as Record<string, string>;
  const first = GROUPS.find((g) => orders.some((o) => groupOf(o.stage) === g)) ?? "new";
  return (
    <Tabs label={t.wkeLead} defaultValue={first} tabs={GROUPS.map((g) => {
      const rows = orders.filter((o) => groupOf(o.stage) === g);
      return {
        id: g,
        label: rows.length ? `${labels[`wkeTab_${g}`]} (${fmtNum(rows.length, lang)})` : labels[`wkeTab_${g}`],
        panel: rows.length ? <ul className="space-y-3">{rows.map((o) => <li key={o.referral_id}><Card o={o} /></li>)}</ul> : <EmptyState title={t.wkeEmpty} />,
      };
    })} />
  );
}

function Meta({ o }: { o: EngineerOrder }) {
  const t = useT();
  const lang = useLang();
  return (
    <p className="flex flex-wrap items-center gap-2 text-sm">
      <Badge tone={tone(o.stage)}>{stageLabel(t, o.stage)}</Badge>
      {isOverdue(o) && <Badge tone="warning">{t.wkOverdue}</Badge>}
      {o.due_date && <span className="text-muted">{t.wkoDueOn}: {fmtDay(o.due_date, lang)}</span>}
    </p>
  );
}

function Card({ o }: { o: EngineerOrder }) {
  const t = useT();
  return (
    <article className="space-y-2 jk-card p-4">
      <h2 className="jk-h2 break-words">{o.title}</h2>
      {o.area && <p className="text-sm text-muted">{o.area}</p>}
      <Meta o={o} />
      <Link href={`/engineer?order=${encodeURIComponent(o.referral_id)}`} className={buttonClass({ variant: "secondary" })}>{t.wkeOpen}<span className="sr-only">: {o.title}</span></Link>
    </article>
  );
}

/** One action with its toast; the order list and the photos are read again afterwards. */
function useWorkAction<V>(id: string, fn: (v: V) => Promise<unknown>, onDone?: () => void) {
  const t = useT();
  const toast = useToast();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: () => {
      toast("success", t.wkSaved);
      onDone?.();
      void qc.invalidateQueries({ queryKey: ["engineer-orders"] });
      void qc.invalidateQueries({ queryKey: ["work-photos", id] });
    },
    onError: (e) => toast("error", workError(t, e)),
  });
}

function Detail({ o }: { o: EngineerOrder }) {
  const t = useT();
  const lang = useLang();
  const working = o.stage === "accepted" || o.stage === "inspected" || o.stage === "scheduled" || o.stage === "in_progress" || o.stage === "returned";
  const place = o.lat != null && o.lng != null ? { lat: o.lat, lng: o.lng } : null;
  return (
    <div className="space-y-4">
      <Link href="/engineer" className="inline-flex min-h-11 items-center text-civic underline">← {t.wkeBack}</Link>
      <header className="space-y-2">
        <h2 className="jk-h2 break-words">{o.title}</h2>
        <p className="text-sm text-muted"><span dir="ltr">{o.ref}</span> · {o.agency_name}</p>
        <Meta o={o} />
        {o.scheduled_date && <p className="text-sm text-muted">{t.wkoPlanned}: {fmtDay(o.scheduled_date, lang)}</p>}
      </header>

      {o.stage === "returned" && o.return_reason && <p role="note" className="rounded-xl border border-amber/60 bg-amber/10 p-3 text-sm"><strong>{t.wkeReturned}:</strong> {o.return_reason}</p>}
      {o.stage === "done" && <p role="status" className="rounded-xl border border-line bg-slate-50 p-3 text-sm">{t.wkeWaiting}</p>}
      {o.stage === "verified" && <p role="status" className="rounded-xl border border-line bg-slate-50 p-3 text-sm">{t.wkeVerified}</p>}

      {o.instructions && (
        <section className="space-y-1 jk-card p-4">
          <h3 className="font-medium">{t.wkeInstructions}</h3>
          <p className="whitespace-pre-wrap break-words">{o.instructions}</p>
        </section>
      )}
      <section className="space-y-2 jk-card p-4">
        <h3 className="font-medium">{t.wkeReport}</h3>
        <p className="whitespace-pre-wrap break-words">{o.description}</p>
      </section>
      <section className="space-y-2 jk-card p-4">
        <h3 className="font-medium">{t.wkeWhere}</h3>
        {o.area && <p>{o.area}</p>}
        {place ? (
          <>
            <IssueMiniMap lat={place.lat} lng={place.lng} label={t.wkeWhere} />
            {!o.exact && <p className="text-sm text-muted">{t.wkeApprox}</p>}
            <a href={`https://www.openstreetmap.org/?mlat=${place.lat}&mlon=${place.lng}#map=18/${place.lat}/${place.lng}`} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center text-civic underline">{t.wkeMap} ↗</a>
          </>
        ) : <p className="text-sm text-muted">{t.wkeNoPlace}</p>}
      </section>

      <Photos o={o} editable={working} />

      {o.stage === "sent" && <Accept o={o} />}
      {working && <Progress o={o} />}
      {working && <Submit o={o} />}
      {(o.stage === "sent" || o.stage === "accepted" || o.stage === "inspected") && <Decline o={o} />}
      <p className="text-xs text-muted">{t.wkeNotOfficial}</p>
    </div>
  );
}

function Photos({ o, editable }: { o: EngineerOrder; editable: boolean }) {
  const t = useT();
  const q = useQuery({ queryKey: ["work-photos", o.referral_id], queryFn: () => fetchWorkPhotos(o.referral_id), retry: false });
  const add = useWorkAction(o.referral_id, (v: { file: File; phase: "progress" | "completion" }) => addWorkPhoto(o.referral_id, v.file, v.phase));
  const remove = useWorkAction(o.referral_id, (id: string) => removeWorkPhoto(o.referral_id, id));
  const photos = q.data ?? [];
  const before = photos.filter((p) => p.phase === "report");
  const mine = photos.filter((p) => p.phase !== "report");
  const picker = (phase: "progress" | "completion", text: string, primary: boolean) => (
    <label className={`${buttonClass({ variant: primary ? "primary" : "secondary" })} cursor-pointer focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-civic`}>
      {text}
      <input type="file" accept="image/*" className="sr-only" disabled={add.isPending}
        onChange={(e) => { const file = e.target.files?.[0]; if (file) add.mutate({ file, phase }); e.target.value = ""; }} />
    </label>
  );
  const kind = t as unknown as Record<string, string>;
  return (
    <>
      <section className="space-y-2 jk-card p-4">
        <h3 className="font-medium">{t.wkeBeforePhotos}</h3>
        {before.length ? (
          <ul className="grid grid-cols-2 gap-2">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {before.map((p) => <li key={p.id}>{p.url && <img src={p.url} alt={p.caption || t.wkeBeforePhotos} loading="lazy" className="h-32 w-full rounded-lg border border-line object-cover" />}</li>)}
          </ul>
        ) : <p className="text-sm text-muted">{t.wkeNoBeforePhotos}</p>}
      </section>
      {(editable || mine.length > 0) && (
        <section className="space-y-3 jk-card p-4">
          <h3 className="font-medium">{t.wkeWorkPhotos}</h3>
          {mine.length > 0 && (
            <ul className="grid grid-cols-2 gap-2">
              {mine.map((p) => (
                <li key={p.id} className="space-y-1">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  {p.url && <img src={p.url} alt={p.caption || kind[`wkeKind_${p.phase}`]} loading="lazy" className="h-32 w-full rounded-lg border border-line object-cover" />}
                  <p className="text-xs text-muted">{kind[`wkeKind_${p.phase}`]}</p>
                  {editable && <Button variant="ghost" disabled={remove.isPending} onClick={() => remove.mutate(p.id)}>{t.wkeRemove}</Button>}
                </li>
              ))}
            </ul>
          )}
          {editable && (
            <>
              <p className="text-sm text-muted">{t.wkePhotoHint}</p>
              <div className="flex flex-wrap gap-2">{picker("completion", t.wkeAfterPhoto, true)}{picker("progress", t.wkeProgressPhoto, false)}</div>
              <p role="status" className="text-sm text-muted">{add.isPending ? t.wkeUploading : ""}</p>
            </>
          )}
        </section>
      )}
    </>
  );
}

function Accept({ o }: { o: EngineerOrder }) {
  const t = useT();
  const m = useWorkAction(o.referral_id, () => setWorkStage(o.referral_id, { stage: "accepted" }));
  return <Button full size="lg" loading={m.isPending} onClick={() => m.mutate(undefined)}>{t.wkeAccept}</Button>;
}

const RANK = { accepted: 1, inspected: 2, scheduled: 3, in_progress: 4 } as const;
function Progress({ o }: { o: EngineerOrder }) {
  const t = useT();
  const [note, setNote] = useState("");
  const [date, setDate] = useState("");
  const [err, setErr] = useState("");
  const rank = o.stage === "returned" ? 3 : RANK[o.stage as keyof typeof RANK];
  const m = useWorkAction(o.referral_id, (stage: "accepted" | "inspected" | "scheduled" | "in_progress") =>
    setWorkStage(o.referral_id, { stage, note: note.trim() || undefined, scheduled_date: stage === "scheduled" ? date : undefined }), () => setNote(""));
  return (
    <section className="space-y-3 jk-card p-4">
      <h3 className="font-medium">{t.wkeProgressTitle}</h3>
      <Textarea label={t.wkeNote} hint={t.wkeNoteHint} value={note} onChange={(e) => setNote(e.target.value)} rows={2} maxLength={1000} error={err || undefined} optional />
      {rank <= 3 && o.stage !== "returned" && (
        <div className="flex flex-wrap items-end gap-2">
          <Input label={t.wkeDate} type="date" value={date} onChange={(e) => setDate(e.target.value)} min={new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Dhaka" }).format(new Date())} />
          <Button variant="secondary" disabled={m.isPending || !date} onClick={() => m.mutate("scheduled")}>{t.wkeSchedule}</Button>
        </div>
      )}
      <div className="flex flex-wrap gap-2">
        {rank < 2 && <Button variant="secondary" disabled={m.isPending} onClick={() => m.mutate("inspected")}>{t.wkeVisited}</Button>}
        {(rank < 4 || o.stage === "returned") && <Button disabled={m.isPending} onClick={() => m.mutate("in_progress")}>{t.wkeStart}</Button>}
        {o.stage !== "returned" && (
          <Button variant="ghost" disabled={m.isPending} onClick={() => { if (!note.trim()) { setErr(t.wkShort); return; } setErr(""); m.mutate(o.stage as keyof typeof RANK); }}>{t.wkeUpdate}</Button>
        )}
      </div>
    </section>
  );
}

function Submit({ o }: { o: EngineerOrder }) {
  const t = useT();
  const [note, setNote] = useState("");
  const [err, setErr] = useState("");
  const [ask, setAsk] = useState(false);
  const m = useWorkAction(o.referral_id, () => submitWork(o.referral_id, note), () => setAsk(false));
  return (
    <form className="space-y-3 jk-card p-4" onSubmit={(e) => { e.preventDefault(); if (note.trim().length < 5) { setErr(t.wkShort); return; } setErr(""); setAsk(true); }}>
      <h3 className="font-medium">{t.wkeSubmitTitle}</h3>
      <Textarea label={t.wkeSubmitNote} value={note} onChange={(e) => setNote(e.target.value)} rows={3} maxLength={1000} error={err || undefined} />
      <Button type="submit" variant="success" full disabled={m.isPending}>{t.wkeSubmit}</Button>
      <Dialog open={ask} onClose={() => !m.isPending && setAsk(false)} busy={m.isPending} title={t.wkeSubmitConfirm} description={t.wkeSubmitConfirmBody}
        actions={<><Button variant="ghost" disabled={m.isPending} onClick={() => setAsk(false)}>{t.wkCancel}</Button><Button variant="success" loading={m.isPending} onClick={() => { setAsk(false); m.mutate(undefined); }}>{t.wkeSubmit}</Button></>} />
    </form>
  );
}

function Decline({ o }: { o: EngineerOrder }) {
  const t = useT();
  const [reason, setReason] = useState("");
  const [err, setErr] = useState("");
  const m = useWorkAction(o.referral_id, () => declineWork(o.referral_id, reason));
  return (
    <details className="jk-card p-4">
      <summary className="min-h-11 cursor-pointer py-2 font-medium">{t.wkeDeclineTitle}</summary>
      <form className="space-y-2" onSubmit={(e) => { e.preventDefault(); if (reason.trim().length < 5) { setErr(t.wkShort); return; } setErr(""); m.mutate(undefined); }}>
        <Textarea label={t.wkeDeclineReason} value={reason} onChange={(e) => setReason(e.target.value)} rows={2} maxLength={500} error={err || undefined} />
        <Button type="submit" variant="danger" disabled={m.isPending}>{t.wkeDecline}</Button>
      </form>
    </details>
  );
}
