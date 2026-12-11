"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import QueryProvider from "@/components/QueryProvider";
import AsyncBlock from "@/components/ui/AsyncBlock";
import Button from "@/components/ui/Button";
import Card from "@/components/ui/Card";
import EmptyState from "@/components/ui/EmptyState";
import Input from "@/components/ui/Input";
import Select from "@/components/ui/Select";
import { useToast } from "@/components/ui/Toast";
import { useT } from "@/components/ui/useT";
import { api } from "@/lib/api-client";
import type { ImportRecord } from "@/lib/project-imports";

export default function ProjectImports() {
  return <QueryProvider><Inner /></QueryProvider>;
}

function Inner() {
  const t = useT();
  const [status, setStatus] = useState("staged");
  const list = useQuery({ queryKey: ["project-imports", status], queryFn: () => api<ImportRecord[]>(`/admin/project-imports?status=${status}`).then((r) => r.data) });
  return (
    <div className="space-y-4">
      <Select label={t.wimShow} value={status} onChange={(e) => setStatus(e.target.value)} options={[{ value: "staged", label: t.wimStaged }, { value: "applied", label: t.wimApplied }]} />
      <AsyncBlock pending={list.isPending} error={list.error} onRetry={() => void list.refetch()}>
        {!list.data?.length ? <EmptyState title={t.wimEmpty} /> : <ul className="space-y-3">{list.data.map((r) => <li key={r.id}><Record r={r} /></li>)}</ul>}
      </AsyncBlock>
    </div>
  );
}

function Record({ r }: { r: ImportRecord }) {
  const t = useT();
  const toast = useToast();
  const qc = useQueryClient();
  const [f, setF] = useState({ ref: "", constituency: "", title: typeof r.payload.title === "string" ? r.payload.title : "", source_url: "", checked_at: "", reason: "", budget: "", verified_at: "" });
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF((x) => ({ ...x, [k]: e.target.value }));
  const act = useMutation({
    mutationFn: (v: { path: string; body: unknown }) => api(`/admin/project-imports/${r.id}/${v.path}`, { body: v.body }),
    onSuccess: () => { toast("success", t.wimDone); void qc.invalidateQueries({ queryKey: ["project-imports"] }); },
    onError: () => toast("error", t.wimFail),
  });
  const apply = { ...(f.ref.trim() ? { ref: f.ref.trim() } : { constituency: f.constituency.trim(), title: f.title.trim() }), source_url: f.source_url.trim(), checked_at: f.checked_at };
  const ready = f.source_url.startsWith("https://") && !!f.checked_at && (!!f.ref.trim() || (!!f.constituency.trim() && f.title.trim().length >= 3));
  return (
    <Card as="div">
      <h2 className="jk-h3 break-all">{r.record_key}</h2>
      <dl className="text-sm">
        {Object.entries(r.payload).slice(0, 20).map(([k, v]) => <div key={k}><dt className="inline text-muted">{k}: </dt><dd className="inline break-words">{typeof v === "string" ? v : JSON.stringify(v)}</dd></div>)}
      </dl>
      {r.status === "staged" && (
        <div className="mt-3 space-y-2">
          <Input label={t.wimLinkRef} value={f.ref} onChange={set("ref")} />
          {!f.ref.trim() && (<><Input label={t.wimSeat} value={f.constituency} onChange={set("constituency")} /><Input label={t.wimTitleField} value={f.title} onChange={set("title")} maxLength={200} /></>)}
          <Input label={t.wimSource} type="url" value={f.source_url} onChange={set("source_url")} />
          <Input label={t.wimChecked} type="date" value={f.checked_at} onChange={set("checked_at")} />
          <Button disabled={!ready} loading={act.isPending} onClick={() => act.mutate({ path: "apply", body: apply })}>{f.ref.trim() ? t.wimLink : t.wimCreate}</Button>
          <Input label={t.wimReason} value={f.reason} onChange={set("reason")} maxLength={300} />
          <Button variant="secondary" disabled={f.reason.trim().length < 5} onClick={() => act.mutate({ path: "reject", body: { reason: f.reason.trim() } })}>{t.wimReject}</Button>
        </div>
      )}
      {r.status === "applied" && (
        <div className="mt-3 space-y-2">
          <p>{t.wimProject} {r.applied_ref}</p>
          {r.budget_confirmed ? <p>{t.wimBudgetDone}</p> : (
            <>
              <p className="text-sm text-muted">{t.wimSecond}</p>
              <Input label={t.wimBudget} value={f.budget} onChange={set("budget")} maxLength={200} />
              <Input label={t.wimVerified} type="date" value={f.verified_at} onChange={set("verified_at")} />
              <Button disabled={!f.budget.trim() || !f.verified_at} loading={act.isPending} onClick={() => act.mutate({ path: "budget", body: { budget: f.budget.trim(), verified_at: f.verified_at } })}>{t.wimConfirm}</Button>
            </>
          )}
        </div>
      )}
    </Card>
  );
}
