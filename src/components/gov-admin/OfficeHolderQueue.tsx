"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import AsyncBlock from "@/components/ui/AsyncBlock";
import Badge from "@/components/ui/Badge";
import Button from "@/components/ui/Button";
import ConfirmAction from "@/components/ui/ConfirmAction";
import EmptyState from "@/components/ui/EmptyState";
import Input from "@/components/ui/Input";
import Select from "@/components/ui/Select";
import Textarea from "@/components/ui/Textarea";
import { useToast } from "@/components/ui/Toast";
import { useLang } from "@/components/ui/useLang";
import { useT } from "@/components/ui/useT";
import { fillNum, fmtDay } from "@/lib/format";
import { endHolderTerm, fetchAdminHolders, publishHolder, saveHolder, withdrawHolder, type AdminHolder } from "@/lib/gov-api";
import { HOLDER_STATUSES, HOLDER_TITLES, holderProblems } from "@/lib/gov-rules";
import { settled, today, useGovFail } from "./bits";

/**
 * Office holders. There is no import of people: each one is typed in here with their own source link and published by a DIFFERENT person.
 * No photo field exists. Drafts the signed-in person created cannot be published by them (the button is off and says why; the database refuses too).
 */
export default function OfficeHolderQueue() {
  const t = useT();
  const [status, setStatus] = useState("");
  const q = useQuery({ queryKey: ["gov-holders", status], queryFn: () => fetchAdminHolders(status) });
  return (
    <div className="space-y-4">
      <NewHolder />
      <Select label={t.gvaFilterStatus} value={status} onChange={(e) => setStatus(e.target.value)} options={[{ value: "", label: t.gvaStatusAll }, ...HOLDER_STATUSES.map((s) => ({ value: s, label: t[`gvaHSt_${s}`] }))]} />
      <AsyncBlock pending={q.isPending} error={q.error} onRetry={() => void q.refetch()} errorText={t.gvaError}>
        {(q.data ?? []).length === 0 ? <EmptyState title={t.gvaHNone} body={t.gvaHNoneBody} /> : (
          <ul className="space-y-3">{(q.data ?? []).map((h) => <li key={h.id}><HolderRow h={h} /></li>)}</ul>
        )}
      </AsyncBlock>
    </div>
  );
}

function NewHolder() {
  const t = useT();
  const toast = useToast();
  const qc = useQueryClient();
  const fail = useGovFail();
  const blank = { body_slug: "", name_bn: "", name_en: "", title: "minister", portfolio_note: "", term_start: "", source_url: "", source_checked_at: "" };
  const [f, setF] = useState(blank);
  const [bad, setBad] = useState<string[]>([]);
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => { setF((s) => ({ ...s, [k]: e.target.value })); setBad([]); };
  const m = useMutation({
    mutationFn: () => saveHolder({ ...f, body_slug: f.body_slug.trim(), name_bn: f.name_bn.trim(), name_en: f.name_en.trim(), source_url: f.source_url.trim(), portfolio_note: f.portfolio_note.trim() || null }),
    onSuccess: () => { toast("success", t.gvaDone); setF(blank); void qc.invalidateQueries({ queryKey: ["gov-holders"] }); },
    onError: fail,
  });
  const err = (k: string) => (bad.includes(k) ? t.gvaFixFields : undefined);
  return (
    <form noValidate onSubmit={(e) => { e.preventDefault(); const p = holderProblems(f, today()); if (p.length) { setBad(p); return; } m.mutate(); }} className="space-y-3 rounded-2xl border border-line bg-white p-4" aria-label={t.gvaHoldersNew}>
      <h2 className="jk-h2">{t.gvaHoldersNew}</h2>
      <p className="text-sm text-muted">{t.gvaHoldersLead}</p>
      {bad.length > 0 && <p role="alert" className="text-sm text-danger">{t.gvaFixFields}</p>}
      <Input label={t.gvaHBody} value={f.body_slug} onChange={set("body_slug")} error={err("body_slug")} />
      <div className="grid gap-3 sm:grid-cols-2">
        <Input label={t.gvaHNameBn} value={f.name_bn} onChange={set("name_bn")} error={err("name_bn")} maxLength={200} />
        <Input label={t.gvaHNameEn} value={f.name_en} onChange={set("name_en")} error={err("name_en")} maxLength={200} />
      </div>
      <Select label={t.gvaHTitle} value={f.title} onChange={set("title")} error={err("title")} options={HOLDER_TITLES.map((x) => ({ value: x, label: t[`gvaTitle_${x}`] }))} />
      <Input label={t.gvaHNoteField} optional value={f.portfolio_note} onChange={set("portfolio_note")} maxLength={300} />
      <div className="grid gap-3 sm:grid-cols-2">
        <Input type="date" label={t.gvaHStart} max={today()} value={f.term_start} onChange={set("term_start")} error={err("term_start")} />
        <Input type="date" label={t.gvaHChecked} max={today()} value={f.source_checked_at} onChange={set("source_checked_at")} error={err("source_checked_at")} />
      </div>
      <Input label={t.gvaHSource} inputMode="url" value={f.source_url} onChange={set("source_url")} error={err("source_url")} />
      <Button type="submit" loading={m.isPending}>{t.gvaHAdd}</Button>
    </form>
  );
}

function HolderRow({ h }: { h: AdminHolder }) {
  const t = useT();
  const lang = useLang();
  const toast = useToast();
  const qc = useQueryClient();
  const fail = useGovFail();
  const [reason, setReason] = useState("");
  const [end, setEnd] = useState("");
  const done = () => { toast("success", t.gvaDone); setReason(""); setEnd(""); void qc.invalidateQueries({ queryKey: ["gov-holders"] }); };
  const pub = useMutation({ mutationFn: () => publishHolder(h.id), onSuccess: done, onError: fail });
  const stop = useMutation({ mutationFn: () => endHolderTerm(h.id, end), onSuccess: done, onError: fail });
  const wd = useMutation({ mutationFn: () => withdrawHolder(h.id, reason.trim()), onSuccess: done, onError: fail });
  const tone = h.status === "published" ? "success" : h.status === "draft" ? "warning" : "neutral";
  return (
    <div className="space-y-2 rounded-xl border border-line bg-white p-3">
      <div className="flex flex-wrap items-center gap-2">
        <Badge tone={tone}>{t[`gvaHSt_${h.status}`]}</Badge>
        <Badge tone="teal">{t[`gvaTitle_${h.title}`]}</Badge>
        {h.created_by_me && <Badge tone="info">{t.gvaMine}</Badge>}
      </div>
      <p className="break-words font-medium">{lang === "bn" ? h.name_bn : h.name_en}</p>
      <p className="text-sm text-muted">{lang === "bn" ? h.body.name_bn : h.body.name_en}</p>
      <p className="text-sm">{fillNum(t.gvaTerm, { from: fmtDay(h.term_start, lang), to: h.term_end ? fmtDay(h.term_end, lang) : t.gvaTermOpen }, lang)}</p>
      <p className="text-sm">
        <a href={h.source_url} target="_blank" rel="noopener noreferrer" className="break-words text-civic underline">{t.gvaOpen}</a>
        {` · ${fillNum(t.gvaCheckedOn, { date: fmtDay(h.source_checked_at, lang) }, lang)}`}
      </p>
      {h.status === "draft" && (
        <div className="space-y-2">
          {h.created_by_me && <p className="text-sm text-muted">{t.gvaSelfReview}</p>}
          {h.body.status !== "verified" && <p className="text-sm text-muted">{t.gvaBodyNotVerified}</p>}
          <ConfirmAction label={t.gvaHPublish} body={t.gvaHPublishBody} disabled={h.created_by_me || h.body.status !== "verified"} loading={pub.isPending} onConfirm={() => settled(pub.mutateAsync())} />
        </div>
      )}
      {h.status === "published" && (
        <div className="space-y-2">
          <Input type="date" label={t.gvaHEndDate} min={h.term_start} max={today()} value={end} onChange={(e) => setEnd(e.target.value)} />
          <ConfirmAction label={t.gvaHEnd} variant="secondary" body={t.gvaHEndBody} disabled={!end} loading={stop.isPending} onConfirm={() => settled(stop.mutateAsync())} />
        </div>
      )}
      {h.status !== "withdrawn" && (
        <div className="space-y-2">
          <Textarea label={t.gvaReason} rows={2} maxLength={500} value={reason} onChange={(e) => setReason(e.target.value)} />
          <ConfirmAction label={t.gvaHWithdraw} variant="danger" body={t.gvaHWithdrawBody} disabled={reason.trim().length < 5} loading={wd.isPending} onConfirm={() => settled(wd.mutateAsync())} />
        </div>
      )}
    </div>
  );
}
