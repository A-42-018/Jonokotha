"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import QueryProvider from "@/components/QueryProvider";
import AsyncBlock from "@/components/ui/AsyncBlock";
import Badge from "@/components/ui/Badge";
import Button from "@/components/ui/Button";
import ConfirmAction from "@/components/ui/ConfirmAction";
import EmptyState from "@/components/ui/EmptyState";
import Input from "@/components/ui/Input";
import Select from "@/components/ui/Select";
import { useToast } from "@/components/ui/Toast";
import { useLang } from "@/components/ui/useLang";
import { useT } from "@/components/ui/useT";
import { fillNum } from "@/lib/format";
import { fetchAdminBodies } from "@/lib/gov-api";
import { confirmLicence, fetchSourceNow, fetchSources, previewSource, registerSource, toggleSource, type Source } from "@/lib/notices-admin-api";
import { settled, useNcaFail } from "./bits";

const KINDS = ["gov_notices", "gov_tenders", "gov_jobs", "gov_gazette", "gov_projects"] as const;
const PARSERS = ["npf_notice_table", "rss", "atom", "link_list_pdf", "json_list", "ckan"] as const;

/** /admin/notice-sources: register a source, record the licence check, preview what the parser reads, switch on and fetch. */
export default function SourceAdmin() {
  return <QueryProvider><Sources /></QueryProvider>;
}

function Sources() {
  const t = useT();
  const [adding, setAdding] = useState(false);
  const q = useQuery({ queryKey: ["notice-sources"], queryFn: fetchSources });
  const list = (q.data ?? []).filter((s) => s.kind.startsWith("gov_"));
  return (
    <div className="space-y-4">
      {adding ? <SourceForm onDone={() => setAdding(false)} /> : <Button onClick={() => setAdding(true)}>{t.ncaAdd}</Button>}
      <AsyncBlock pending={q.isPending} error={q.error} onRetry={() => void q.refetch()} errorText={t.ncaError}>
        {list.length === 0 ? <EmptyState title={t.ncaNoSources} body={t.ncaNoSourcesBody} /> : (
          <ul className="space-y-3">{list.map((s) => <li key={s.key}><SourceRow s={s} /></li>)}</ul>
        )}
      </AsyncBlock>
    </div>
  );
}

function SourceForm({ onDone }: { onDone: () => void }) {
  const t = useT();
  const toast = useToast();
  const fail = useNcaFail();
  const qc = useQueryClient();
  const [f, setF] = useState({ key: "", name: "", url: "", license: "", kind: "gov_notices", parser: "npf_notice_table", issuer: "", hours: "24", detail: false });
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF((x) => ({ ...x, [k]: e.target.value }));
  const bodies = useQuery({ queryKey: ["gov-bodies", "verified"], queryFn: () => fetchAdminBodies({ status: "verified" }) });
  const save = useMutation({
    mutationFn: () => registerSource({
      key: f.key.trim(), name: f.name.trim(), url: f.url.trim(), license: f.license.trim(), kind: f.kind, parser: f.parser,
      ...(f.issuer ? { issuer: f.issuer } : {}), refresh_hours: Number(f.hours) || 24, fetch_detail: f.detail,
    }),
    onSuccess: () => { toast("success", t.ncaSaved); void qc.invalidateQueries({ queryKey: ["notice-sources"] }); onDone(); },
    onError: fail,
  });
  const ready = f.key.trim().length >= 3 && f.name.trim().length >= 3 && f.url.startsWith("https://") && f.license.trim().length >= 2 && (!!f.issuer || f.kind === "gov_projects");
  const submit = (e: FormEvent) => { e.preventDefault(); if (ready) save.mutate(); };
  return (
    <form onSubmit={submit} className="space-y-3 rounded-xl border border-line bg-white p-3">
      <Input label={t.ncaFKey} value={f.key} onChange={set("key")} maxLength={60} />
      <Input label={t.ncaFName} value={f.name} onChange={set("name")} maxLength={120} />
      <Input label={t.ncaFUrl} type="url" value={f.url} onChange={set("url")} maxLength={500} />
      <Input label={t.ncaFLicense} value={f.license} onChange={set("license")} maxLength={200} />
      <div className="grid gap-3 sm:grid-cols-2">
        <Select label={t.ncaFKind} value={f.kind} onChange={set("kind")} options={KINDS.map((k) => ({ value: k, label: t[`ncaKind_${k}`] }))} />
        <Select label={t.ncaFParser} value={f.parser} onChange={set("parser")} options={PARSERS.map((p) => ({ value: p, label: t[`ncaParser_${p}`] }))} />
        <Select label={t.ncaFIssuer} value={f.issuer} onChange={set("issuer")} placeholder={t.ncaPick} error={bodies.error ? t.ncaError : undefined}
          options={(bodies.data ?? []).map((b) => ({ value: b.slug, label: `${b.name_bn} (${b.name_en})` }))} />
        <Input label={t.ncaFHours} type="number" min={1} max={8760} value={f.hours} onChange={set("hours")} />
      </div>
      <label className="flex min-h-11 items-center gap-2">
        <input type="checkbox" checked={f.detail} onChange={(e) => setF((x) => ({ ...x, detail: e.target.checked }))} />
        <span>{t.ncaFDetail}</span>
      </label>
      <div className="flex flex-wrap gap-2">
        <Button type="submit" disabled={!ready} loading={save.isPending}>{t.ncaSave}</Button>
        <Button type="button" variant="ghost" onClick={onDone}>{t.cpCancel}</Button>
      </div>
    </form>
  );
}

function SourceRow({ s }: { s: Source }) {
  const t = useT();
  const lang = useLang();
  const toast = useToast();
  const fail = useNcaFail();
  const qc = useQueryClient();
  const done = () => void qc.invalidateQueries({ queryKey: ["notice-sources"] });
  const licence = useMutation({ mutationFn: () => confirmLicence(s.key, true), onSuccess: done, onError: fail });
  const toggle = useMutation({ mutationFn: (on: boolean) => toggleSource(s.key, on), onSuccess: done, onError: fail });
  const preview = useMutation({ mutationFn: () => previewSource(s.key), onError: fail });
  const now = useMutation({
    mutationFn: () => fetchSourceNow(s.key),
    onSuccess: (r) => {
      if (r.error === "collector_off") toast("error", t.ncaCollectorOff);
      else if (r.status !== "ok" && r.status !== "unchanged") toast("error", fillNum(t.ncaFetchFail, { why: r.error ?? r.status }, lang));
      else toast("success", fillNum(t.ncaFetched, { n: r.staged ?? 0, m: r.merged ?? 0, d: r.deferred ?? 0 }, lang));
      done();
    },
    onError: fail,
  });
  const p = preview.data;
  return (
    <div className="space-y-2 rounded-xl border border-line bg-white p-3">
      <div className="flex flex-wrap items-center gap-2">
        <Badge tone={s.enabled ? "success" : "neutral"}>{s.enabled ? t.ncaOn : t.ncaOff}</Badge>
        <Badge tone={s.license_ok ? "teal" : "warning"}>{s.license_ok ? t.ncaLicenceOk : t.ncaLicenceNo}</Badge>
        <Badge>{t[`ncaKind_${s.kind as (typeof KINDS)[number]}`]}</Badge>
      </div>
      <p className="break-words font-medium">{s.name}</p>
      <a href={s.url} target="_blank" rel="noopener noreferrer" className="block break-all text-sm text-civic underline">{s.url}</a>
      <p className="break-words text-sm text-muted">{s.license}</p>
      <div className="flex flex-wrap gap-2">
        {!s.license_ok && <ConfirmAction label={t.ncaLicenceBtn} body={t.ncaLicenceBody} loading={licence.isPending} onConfirm={() => settled(licence.mutateAsync())} />}
        {s.license_ok && <Button variant="secondary" loading={toggle.isPending} onClick={() => toggle.mutate(!s.enabled)}>{s.enabled ? t.ncaTurnOff : t.ncaTurnOn}</Button>}
        <Button variant="secondary" loading={preview.isPending} onClick={() => preview.mutate()}>{t.ncaPreview}</Button>
        {s.enabled && <Button variant="secondary" loading={now.isPending} onClick={() => now.mutate()}>{t.ncaFetch}</Button>}
      </div>
      {p && (
        <div role="status" className="space-y-1 text-sm">
          <p>{p.outcome !== "ok" ? fillNum(t.ncaPreviewFail, { why: p.outcome }, lang) : p.total === 0 ? t.ncaPreviewNone : fillNum(t.ncaPreviewFound, { n: p.total }, lang)}</p>
          <ul className="list-disc space-y-1 ps-5">
            {p.items.map((i) => (
              <li key={i.url} className="break-words">
                <a href={i.url} target="_blank" rel="noopener noreferrer" className="text-civic underline">{i.title}</a>
                {[i.issued_on, i.memo_no].filter(Boolean).map((v) => <span key={v} className="text-muted"> · {v}</span>)}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
