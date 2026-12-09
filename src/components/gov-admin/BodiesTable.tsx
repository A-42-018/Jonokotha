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
import { decideBody, fetchAdminBodies, type AdminBody } from "@/lib/gov-api";
import { BODY_STATUSES } from "@/lib/gov-rules";
import BodyForm from "./BodyForm";
import { settled, useGovFail } from "./bits";

/** Every body, newest work first. Draft bodies created by the signed-in person cannot be verified by them: the button is off and says why (the database refuses too). */
export default function BodiesTable() {
  const t = useT();
  const [status, setStatus] = useState("");
  const [text, setText] = useState("");
  const [editing, setEditing] = useState<AdminBody | "new" | null>(null);
  const q = useQuery({ queryKey: ["gov-bodies", status, text], queryFn: () => fetchAdminBodies({ status, q: text.trim() }) });
  return (
    <div className="space-y-4">
      {editing ? <BodyForm initial={editing === "new" ? undefined : editing} onDone={() => setEditing(null)} onCancel={() => setEditing(null)} /> : <Button onClick={() => setEditing("new")}>{t.gvaBodiesNew}</Button>}
      <div className="grid gap-3 sm:grid-cols-2">
        <Select label={t.gvaFilterStatus} value={status} onChange={(e) => setStatus(e.target.value)} options={[{ value: "", label: t.gvaStatusAll }, ...BODY_STATUSES.map((s) => ({ value: s, label: t[`gvaSt_${s}`] }))]} />
        <Input label={t.gvaSearch} value={text} onChange={(e) => setText(e.target.value)} maxLength={80} />
      </div>
      <AsyncBlock pending={q.isPending} error={q.error} onRetry={() => void q.refetch()} errorText={t.gvaError}>
        {(q.data ?? []).length === 0 ? <EmptyState title={t.gvaNoBodies} body={t.gvaNoBodiesBody} /> : (
          <ul className="space-y-3">{(q.data ?? []).map((b) => <li key={b.slug}><BodyRow b={b} onEdit={() => setEditing(b)} /></li>)}</ul>
        )}
      </AsyncBlock>
    </div>
  );
}

function BodyRow({ b, onEdit }: { b: AdminBody; onEdit: () => void }) {
  const t = useT();
  const lang = useLang();
  const toast = useToast();
  const qc = useQueryClient();
  const fail = useGovFail();
  const [reason, setReason] = useState("");
  const done = () => { toast("success", t.gvaDone); setReason(""); void qc.invalidateQueries({ queryKey: ["gov-bodies"] }); };
  const decide = useMutation({ mutationFn: (d: "verify" | "reject" | "deactivate" | "reactivate") => decideBody(b.slug, d, reason.trim() || undefined), onSuccess: done, onError: fail });
  const tone = b.status === "verified" ? "success" : b.status === "inactive" ? "neutral" : "warning";
  const needReason = reason.trim().length < 5;
  return (
    <div className="space-y-2 rounded-xl border border-line bg-white p-3">
      <div className="flex flex-wrap items-center gap-2">
        <Badge tone={tone}>{t[`gvaSt_${b.status}`]}</Badge>
        <Badge tone="teal">{t[`gvaKind_${b.kind}`]}</Badge>
        <Badge>{t[`gvaLevel_${b.level}`]}</Badge>
        {b.created_by_me && <Badge tone="info">{t.gvaMine}</Badge>}
      </div>
      <p className="break-words font-medium">{lang === "bn" ? b.name_bn : b.name_en}</p>
      <p className="break-all text-sm text-muted">{b.slug}</p>
      {b.source_url && (
        <p className="text-sm">
          <a href={b.source_url} target="_blank" rel="noopener noreferrer" className="break-words text-civic underline">{t.gvaOpen}</a>
          {b.source_checked_at ? ` · ${fillNum(t.gvaCheckedOn, { date: fmtDay(b.source_checked_at, lang) }, lang)}` : ""}
        </p>
      )}
      {b.review_note && <p className="text-sm text-muted">{b.review_note}</p>}
      <div className="flex flex-wrap items-center gap-2">
        {b.status !== "inactive" && <Button variant="secondary" onClick={onEdit}>{t.gvaEdit}</Button>}
        {b.status === "draft" && <ConfirmAction label={t.gvaVerify} body={t.gvaVerifyBody} disabled={b.created_by_me || !b.source_url} loading={decide.isPending} onConfirm={() => settled(decide.mutateAsync("verify"))} />}
        {b.status === "inactive" && <Button variant="secondary" loading={decide.isPending} onClick={() => decide.mutate("reactivate")}>{t.gvaReactivate}</Button>}
      </div>
      {b.status === "draft" && b.created_by_me && <p className="text-sm text-muted">{t.gvaSelfVerify}</p>}
      {b.status !== "inactive" && (
        <div className="space-y-2">
          <Textarea label={t.gvaReason} rows={2} maxLength={500} value={reason} onChange={(e) => setReason(e.target.value)} />
          <div className="flex flex-wrap gap-2">
            {b.status === "draft" && <ConfirmAction label={t.gvaReject} variant="secondary" body={t.gvaRejectBody} disabled={needReason} loading={decide.isPending} onConfirm={() => settled(decide.mutateAsync("reject"))} />}
            <ConfirmAction label={t.gvaDeactivate} variant="danger" body={t.gvaDeactivateBody} disabled={needReason} loading={decide.isPending} onConfirm={() => settled(decide.mutateAsync("deactivate"))} />
          </div>
        </div>
      )}
    </div>
  );
}
