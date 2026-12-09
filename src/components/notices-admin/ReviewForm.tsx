"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import AsyncBlock from "@/components/ui/AsyncBlock";
import Button from "@/components/ui/Button";
import ConfirmAction from "@/components/ui/ConfirmAction";
import Input from "@/components/ui/Input";
import Select from "@/components/ui/Select";
import Textarea from "@/components/ui/Textarea";
import { useToast } from "@/components/ui/Toast";
import { useLang } from "@/components/ui/useLang";
import { useT } from "@/components/ui/useT";
import { AREA_SEARCH_MIN, searchAreaRecords, type AreaRow } from "@/lib/admin-rest-api";
import { fillNum } from "@/lib/format";
import { fetchAdminBodies, type AdminBody } from "@/lib/gov-api";
import { FIELD_MAX, KIND_LABELS, NOTICE_KINDS } from "@/lib/notice-rules";
import { fetchQueueDetail, reviewNotice, type QueueDetail, type ReviewInput } from "@/lib/notices-admin-api";
import { settled, useNcaFail } from "./bits";
import DuplicateHints from "./DuplicateHints";

/** One collected item: the official page and its files beside the fields the reviewer writes. Approve publishes; drop and duplicate never publish. */
export default function ReviewForm({ noticeRef, onDone }: { noticeRef: string; onDone: () => void }) {
  const t = useT();
  const detail = useQuery({ queryKey: ["notice-queue-item", noticeRef], queryFn: () => fetchQueueDetail(noticeRef) });
  const bodies = useQuery({ queryKey: ["gov-bodies", "verified"], queryFn: () => fetchAdminBodies({ status: "verified" }) });
  return (
    <AsyncBlock pending={detail.isPending || bodies.isPending} error={detail.error ?? bodies.error} onRetry={() => { void detail.refetch(); void bodies.refetch(); }} errorText={t.ncaError}>
      {detail.data && bodies.data && <Fields d={detail.data} bodies={bodies.data} onDone={onDone} />}
    </AsyncBlock>
  );
}

function Fields({ d, bodies, onDone }: { d: QueueDetail; bodies: AdminBody[]; onDone: () => void }) {
  const t = useT();
  const lang = useLang();
  const toast = useToast();
  const fail = useNcaFail();
  const qc = useQueryClient();
  const n = d.notice;
  const [f, setF] = useState({
    title_bn: n.title_bn ?? "", summary_bn: n.summary_bn ?? "", title_en: n.title_en ?? "", summary_en: n.summary_en ?? "", kind: n.kind,
    issuer: bodies.find((b) => b.id === n.issuer_body_id)?.slug ?? "", issued_on: n.issued_on ?? "", closes: n.closes_at ? n.closes_at.slice(0, 10) : "", memo_no: n.memo_no ?? "", scope: "keep",
  });
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF((x) => ({ ...x, [k]: e.target.value }));
  const [seats, setSeats] = useState<AreaRow[]>([]);
  const [reason, setReason] = useState("");
  const review = useMutation({
    mutationFn: (input: ReviewInput) => reviewNotice(n.ref, input),
    onSuccess: (r) => { toast("success", r.status === "published" ? t.ncaApproved : t.ncaRejected); void qc.invalidateQueries({ queryKey: ["notice-queue"] }); onDone(); },
    onError: fail,
  });

  // only what the reviewer changed is sent, so a closing time collected from the page is not rounded to a day
  const changes = () => {
    const out: Record<string, unknown> = {};
    const put = (k: string, now: string, was: string | null) => { if (now.trim() !== (was ?? "")) out[k] = now.trim() || null; };
    put("title_bn", f.title_bn, n.title_bn); put("title_en", f.title_en, n.title_en);
    put("summary_bn", f.summary_bn, n.summary_bn); put("summary_en", f.summary_en, n.summary_en);
    put("issued_on", f.issued_on, n.issued_on); put("memo_no", f.memo_no, n.memo_no);
    put("closes_at", f.closes, n.closes_at ? n.closes_at.slice(0, 10) : null);
    if (f.kind !== n.kind) out.kind = f.kind;
    if (f.issuer && bodies.find((b) => b.slug === f.issuer)?.id !== n.issuer_body_id) out.issuer = f.issuer;
    if (f.scope === "national") { out.scope_level = "national"; out.areas = []; }
    return out;
  };
  const seatKeys = f.scope === "constituency" ? seats.map((s) => s.key) : [];
  const ready = f.title_bn.trim().length >= 3 && f.summary_bn.trim().length >= 10 && !!f.issuer && (f.scope !== "constituency" || seatKeys.length > 0);
  const approve = () => settled(review.mutateAsync({ decision: "approve", changes: changes(), ...(seatKeys.length ? { constituencies: seatKeys } : {}) }));

  return (
    <div className="space-y-3 border-t border-line pt-3">
      {n.source_url && <a href={n.source_url} target="_blank" rel="noopener noreferrer" className="block break-all text-civic underline">{t.ncaOpenSource}: {n.source_url}</a>}
      {d.files.length > 0 && (
        <div>
          <h3 className="font-medium">{t.ncaFiles}</h3>
          <ul className="list-disc ps-5">
            {d.files.map((x) => x.url && <li key={x.id}><a href={x.url} target="_blank" rel="noopener noreferrer" className="break-all text-civic underline">{x.title ?? t.ncaFile}</a></li>)}
          </ul>
        </div>
      )}
      <p className="text-sm text-muted">{t.ncaFound}: {n.title_bn ?? n.title_en}</p>
      <DuplicateHints hints={d.possible_duplicates} busy={review.isPending} onDuplicate={(ref) => settled(review.mutateAsync({ decision: "duplicate", duplicate_of: ref }))} />
      <Input label={t.ncaTitleBn} value={f.title_bn} onChange={set("title_bn")} maxLength={FIELD_MAX.title} />
      <Textarea label={t.ncaSummaryBn} hint={t.ncaSummaryHint} rows={4} value={f.summary_bn} onChange={set("summary_bn")} maxLength={FIELD_MAX.summary} />
      <Input label={t.ncaTitleEn} value={f.title_en} onChange={set("title_en")} maxLength={FIELD_MAX.title} optional />
      <Textarea label={t.ncaSummaryEn} rows={3} value={f.summary_en} onChange={set("summary_en")} maxLength={FIELD_MAX.summary} optional />
      <div className="grid gap-3 sm:grid-cols-2">
        <Select label={t.ncaKind} value={f.kind} onChange={set("kind")} options={NOTICE_KINDS.map((k) => ({ value: k, label: KIND_LABELS[k][lang === "bn" ? "bn" : "en"] }))} />
        <Select label={t.ncaIssuer} value={f.issuer} onChange={set("issuer")} placeholder={t.ncaPick} options={bodies.map((b) => ({ value: b.slug, label: lang === "bn" ? b.name_bn : b.name_en }))} />
        <Input label={t.ncaIssued} type="date" value={f.issued_on} onChange={set("issued_on")} optional />
        <Input label={t.ncaCloses} type="date" value={f.closes} onChange={set("closes")} optional />
        <Input label={t.ncaMemo} value={f.memo_no} onChange={set("memo_no")} maxLength={FIELD_MAX.memo} optional />
        <Select label={t.ncaScope} value={f.scope} onChange={set("scope")} options={(["keep", "national", "constituency"] as const).map((s) => ({ value: s, label: t[`ncaScope_${s}`] }))} />
      </div>
      {f.scope === "constituency" && <SeatPicker chosen={seats} onChange={setSeats} />}
      <ConfirmAction label={t.ncaApprove} body={t.ncaApproveBody} disabled={!ready} loading={review.isPending} onConfirm={approve} />
      <Textarea label={t.ncaReason} rows={2} value={reason} onChange={(e) => setReason(e.target.value)} maxLength={FIELD_MAX.note} />
      <ConfirmAction label={t.ncaReject} variant="danger" body={t.ncaRejectBody} disabled={reason.trim().length < 5} loading={review.isPending}
        onConfirm={() => settled(review.mutateAsync({ decision: "reject", note: reason.trim() }))} />
    </div>
  );
}

function SeatPicker({ chosen, onChange }: { chosen: AreaRow[]; onChange: (v: AreaRow[]) => void }) {
  const t = useT();
  const lang = useLang();
  const [text, setText] = useState("");
  const wanted = text.trim().length >= AREA_SEARCH_MIN;
  const found = useQuery({ queryKey: ["seat-search", text.trim()], queryFn: () => searchAreaRecords(text), enabled: wanted });
  const name = (a: AreaRow) => (lang === "bn" ? a.name_bn : a.name_en);
  const rest = (found.data ?? []).filter((a) => !chosen.some((c) => c.key === a.key)).slice(0, 8);
  return (
    <div className="space-y-2">
      <Input label={t.ncaSeatSearch} value={text} onChange={(e) => setText(e.target.value)} maxLength={80} error={found.error ? t.ncaError : undefined} />
      {wanted && found.data && found.data.length === 0 && <p className="text-sm text-muted">{t.ncaSeatNone}</p>}
      <div className="flex flex-wrap gap-2">{rest.map((a) => <Button key={a.key} variant="secondary" onClick={() => onChange([...chosen, a])}>{name(a)}</Button>)}</div>
      <div className="flex flex-wrap gap-2">
        {chosen.map((a) => <Button key={a.key} variant="ghost" onClick={() => onChange(chosen.filter((c) => c.key !== a.key))}>{fillNum(t.ncaSeatRemove, { name: name(a) }, lang)}</Button>)}
      </div>
    </div>
  );
}
