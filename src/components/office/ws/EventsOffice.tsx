"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import QueryProvider from "@/components/QueryProvider";
import Badge from "@/components/ui/Badge";
import Button from "@/components/ui/Button";
import EmptyState from "@/components/ui/EmptyState";
import Input from "@/components/ui/Input";
import Select from "@/components/ui/Select";
import Textarea from "@/components/ui/Textarea";
import { useToast } from "@/components/ui/Toast";
import { useLang } from "@/components/ui/useLang";
import { useT } from "@/components/ui/useT";
import { fmtDate } from "@/lib/format";
import {
  cancelEvent, cancelNeedsReason, changeEvent, createEvent, emptyEventForm, EVENT_KINDS, eventBackToDraft, eventBody, eventFormErrors, eventToForm, fetchOfficeEvents,
  type EventForm, type OfficeEvent,
} from "@/lib/mp-works-api";
import EventOutcomeOffice from "./EventOutcomeOffice";
import Boundary, { isSwitchedOff, label, saveError } from "./Boundary";

/** Area events for the office: write, publish (or send to the MP where approval is on), change, cancel with a public reason. The database decides who may do what. */
export default function EventsOffice({ constituency }: { constituency: string }) {
  return <QueryProvider><Inner constituency={constituency} /></QueryProvider>;
}

function Inner({ constituency }: { constituency: string }) {
  const t = useT();
  const q = useQuery({ queryKey: ["office-events", constituency], queryFn: () => fetchOfficeEvents(constituency), retry: false });
  const [editing, setEditing] = useState<OfficeEvent | null>(null);
  // No form while the feature is off: nothing typed into it could be saved.
  if (q.isError && isSwitchedOff(q.error)) return <EmptyState title={t.capNotOn} />;
  return (
    <div className="space-y-4">
      <EventForm key={editing?.ref ?? "new"} constituency={constituency} editing={editing} onDone={() => setEditing(null)} />
      <section aria-labelledby="ae-list" className="space-y-3">
        <h2 id="ae-list" className="jk-h2">{t.aeoListTitle}</h2>
        <Boundary q={q} isEmpty={(d) => d.length === 0} emptyTitle={t.aeoNone}>
          {(rows) => <ul className="space-y-3">{rows.map((e) => <li key={e.ref}><EventCard e={e} constituency={constituency} onChange={() => { setEditing(e); window.scrollTo?.({ top: 0 }); }} /></li>)}</ul>}
        </Boundary>
      </section>
    </div>
  );
}

function EventForm({ constituency, editing, onDone }: { constituency: string; editing: OfficeEvent | null; onDone: () => void }) {
  const t = useT();
  const toast = useToast();
  const qc = useQueryClient();
  const [f, setF] = useState<EventForm>(() => (editing ? eventToForm(editing) : emptyEventForm()));
  const [err, setErr] = useState<ReturnType<typeof eventFormErrors>>({});
  const [key, setKey] = useState(() => crypto.randomUUID());
  const set = (k: keyof EventForm) => (e: { target: { value: string } }) => setF((s) => ({ ...s, [k]: e.target.value }));
  const save = useMutation({
    mutationFn: (publish: boolean) => {
      const body = eventBody(f, constituency, publish, !!editing);
      return editing ? changeEvent(editing.ref, body) : createEvent(body, key);
    },
    onSuccess: (r, publish) => {
      toast("success", r.approval_required ? t.aeoSentToMp : publish && r.status === "published" ? t.aeoPublished : t.aeoSaved);
      if (!editing) { setF(emptyEventForm()); setKey(crypto.randomUUID()); }
      void qc.invalidateQueries({ queryKey: ["office-events", constituency] });
      void qc.invalidateQueries({ queryKey: ["approval-queue", constituency] });
      onDone();
    },
    onError: (e) => toast("error", saveError(t, e)),
  });
  const submit = (publish: boolean) => {
    const e = eventFormErrors(f);
    setErr(e);
    if (Object.keys(e).length === 0) save.mutate(publish);
  };
  return (
    <form noValidate className="space-y-3 rounded-2xl border border-line bg-white p-4" onSubmit={(e) => { e.preventDefault(); submit(false); }}>
      <h2 className="jk-h2">{editing ? t.aeoEditTitle : t.aeoNew}</h2>
      {editing && <p className="text-sm text-muted">{t.aeoRef}: <span dir="ltr">{editing.ref}</span></p>}
      <Select label={t.aeoKind} value={f.kind} onChange={set("kind")} options={EVENT_KINDS.map((k) => ({ value: k, label: label(t, "aeoKind_", k) }))} />
      <Input label={t.aeoName} value={f.title} onChange={set("title")} maxLength={150} error={err.title ? t.aeoNameShort : undefined} />
      <Textarea label={t.aeoDesc} value={f.description} onChange={set("description")} rows={3} maxLength={1500} optional />
      <div className="grid gap-3 sm:grid-cols-2">
        <Input label={t.aeoStarts} type="datetime-local" value={f.starts_at} onChange={set("starts_at")} error={err.starts_at ? t.aeoStartsNeeded : undefined} />
        <Input label={t.aeoEnds} type="datetime-local" value={f.ends_at} onChange={set("ends_at")} error={err.ends_at ? t.aeoEndsBefore : undefined} optional />
        <Input label={t.aeoVenue} value={f.venue_text} onChange={set("venue_text")} maxLength={200} optional />
        <Input label={t.aeoProject} dir="ltr" value={f.project_ref} onChange={set("project_ref")} maxLength={64} optional />
      </div>
      <Input label={t.aeoSource} type="url" dir="ltr" value={f.source_url} onChange={set("source_url")} maxLength={500} error={err.source_url ? t.aeoSourceBad : undefined} optional />
      <p className="text-sm text-muted">{t.aeoPublicWarn}</p>
      <div className="flex flex-wrap gap-2">
        <Button type="submit" variant="secondary" disabled={save.isPending}>{editing && editing.status !== "draft" ? t.aeoSave : t.aeoSaveDraft}</Button>
        {(!editing || editing.status === "draft") && <Button type="button" disabled={save.isPending} onClick={() => submit(true)}>{t.aeoPublish}</Button>}
        {editing && <Button type="button" variant="ghost" disabled={save.isPending} onClick={onDone}>{t.aeoCloseForm}</Button>}
      </div>
    </form>
  );
}

const TONE = { draft: undefined, pending_approval: "warning", published: "success", cancelled: "danger" } as const;

function EventCard({ e, constituency, onChange }: { e: OfficeEvent; constituency: string; onChange: () => void }) {
  const t = useT();
  const lang = useLang();
  const toast = useToast();
  const qc = useQueryClient();
  const [asking, setAsking] = useState(false);
  const [why, setWhy] = useState("");
  const [err, setErr] = useState("");
  const refresh = () => { void qc.invalidateQueries({ queryKey: ["office-events", constituency] }); void qc.invalidateQueries({ queryKey: ["approval-queue", constituency] }); };
  const cancel = useMutation({
    mutationFn: () => cancelEvent(e.ref, why),
    onSuccess: () => { toast("success", t.aeoCancelled); setAsking(false); setWhy(""); refresh(); },
    onError: (x) => toast("error", saveError(t, x)),
  });
  const back = useMutation({
    mutationFn: () => eventBackToDraft(e.ref),
    onSuccess: () => { toast("success", t.aeoBackDone); refresh(); },
    onError: (x) => toast("error", saveError(t, x)),
  });
  return (
    <article className="space-y-2 rounded-2xl border border-line bg-white p-4">
      <div className="flex flex-wrap items-center gap-2">
        <Badge tone={TONE[e.status]}>{label(t, "aeoStatus_", e.status)}</Badge>
        <Badge tone="info">{label(t, "aeoKind_", e.kind)}</Badge>
        {e.is_sample && <Badge>{t.aeoSample}</Badge>}
        <span className="text-sm text-muted" dir="ltr">{e.ref}</span>
      </div>
      <h3 className="jk-h2">{e.title}</h3>
      <p className="text-sm text-muted">{fmtDate(e.starts_at, lang)}{e.ends_at ? ` – ${fmtDate(e.ends_at, lang)}` : ""}{e.venue_text ? ` · ${e.venue_text}` : ""}</p>
      {e.status === "cancelled" && e.cancel_reason && <p className="text-sm">{t.aeoCancelReason}: {e.cancel_reason}</p>}
      {e.status !== "cancelled" && (
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" onClick={onChange}>{t.aeoChange}<span className="sr-only">: {e.title}</span></Button>
          {e.status === "pending_approval" && <Button variant="ghost" loading={back.isPending} onClick={() => back.mutate()}>{t.aeoBackToDraft}</Button>}
          {e.status !== "draft" && <Button variant="ghost" aria-expanded={asking} onClick={() => setAsking(!asking)}>{t.aeoCancel}<span className="sr-only">: {e.title}</span></Button>}
        </div>
      )}
      {e.status === "published" && <EventOutcomeOffice event={e.ref} startsAt={e.starts_at} />}
      {asking && (
        <form className="space-y-2 rounded-xl bg-slate-50 p-3" onSubmit={(x) => { x.preventDefault(); if (cancelNeedsReason(why)) { setErr(t.aeoCancelShort); return; } setErr(""); cancel.mutate(); }}>
          <Textarea label={t.aeoCancelWhy} value={why} onChange={(x) => setWhy(x.target.value)} rows={2} maxLength={300} error={err || undefined} />
          <Button type="submit" disabled={cancel.isPending}>{t.aeoCancelSend}</Button>
        </form>
      )}
    </article>
  );
}
