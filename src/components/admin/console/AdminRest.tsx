"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import QueryProvider from "@/components/QueryProvider";
import Badge from "@/components/ui/Badge";
import Button from "@/components/ui/Button";
import Input from "@/components/ui/Input";
import Select from "@/components/ui/Select";
import Table from "@/components/ui/Table";
import { useToast } from "@/components/ui/Toast";
import { useLang } from "@/components/ui/useLang";
import { useT } from "@/components/ui/useT";
import { AREA_SEARCH_MIN, METHODS, addSource, checkSource, demoAction, fetchKnowledgeSources, fetchSystemHealth, saveArea, searchAreaRecords, sourceAction, type AreaRow, type KnowledgeSource } from "@/lib/admin-rest-api";
import { ApiError } from "@/lib/api-client";
import { fmtDate } from "@/lib/format";
import type { Dict } from "@/lib/i18n";

// WP 16 (b), last panels. Each one reads and writes only through the existing admin routes; the database refuses what the role may not do.
const wrap = (children: React.ReactNode) => <QueryProvider>{children}</QueryProvider>;
const get = (t: Dict, k: string) => (t as unknown as Record<string, string>)[k] ?? k;

function failText(t: Dict, e: unknown) {
  if (e instanceof ApiError && e.isNetwork) return t.acOffline;
  if (e instanceof ApiError && e.status === 403) return t.acNoAccess;
  return t.acFailed;
}
function LoadState({ q, t }: { q: { isPending: boolean; isError: boolean; error: unknown; refetch: () => unknown }; t: Dict }) {
  if (q.isPending) return <p role="status" className="text-muted">{t.apLoading}</p>;
  if (q.isError) return (
    <div role="alert" className="space-y-2 rounded-xl border border-danger bg-white p-3">
      <p>{failText(t, q.error)}</p>
      <Button variant="secondary" onClick={() => void q.refetch()}>{t.apRetry}</Button>
    </div>
  );
  return null;
}

// ---- Area records: find an area, fix its names or district, close or reopen it ----
export function AreaRecordsPanel() { return wrap(<AreaRecordsInner />); }
function AreaRecordsInner() {
  const t = useT();
  const toast = useToast();
  const [term, setTerm] = useState("");
  const [asked, setAsked] = useState("");
  const [sel, setSel] = useState<AreaRow | null>(null);
  const [nameBn, setNameBn] = useState("");
  const [nameEn, setNameEn] = useState("");
  const [district, setDistrict] = useState("");
  const [short, setShort] = useState(false);
  const found = useQuery({ queryKey: ["admin", "areas", asked], queryFn: () => searchAreaRecords(asked), enabled: asked.length >= AREA_SEARCH_MIN });
  const save = useMutation({
    mutationFn: (active?: boolean) => saveArea(sel!.key, { name_bn: nameBn, name_en: nameEn, district, is_active: active }),
    onSuccess: () => toast("success", t.acDone),
    onError: (e) => toast("error", failText(t, e)),
  });
  function pick(r: AreaRow) { setSel(r); setNameBn(r.name_bn); setNameEn(r.name_en); setDistrict(r.district ?? ""); }
  function search(e: React.FormEvent) {
    e.preventDefault();
    const v = term.trim();
    setShort(v.length < AREA_SEARCH_MIN);
    if (v.length >= AREA_SEARCH_MIN) { setAsked(v); setSel(null); }
  }
  return (
    <section aria-labelledby="ar-h" className="space-y-4">
      <h2 id="ar-h" className="jk-h2">{t.arRecTitle}</h2>
      <p className="text-sm text-muted">{t.arNote}</p>
      <form onSubmit={search} noValidate className="flex flex-wrap items-end gap-3">
        <Input label={t.arSearch} hint={t.arSearchHint} value={term} error={short ? t.arShort : undefined} onChange={(e) => setTerm(e.target.value)} />
        <Button type="submit" loading={found.isFetching}>{t.arFind}</Button>
      </form>
      {asked && <LoadState q={found} t={t} />}
      {found.data && (
        <Table<AreaRow>
          caption={t.arRecTitle}
          rows={found.data}
          rowKey={(r) => r.key}
          empty={<p className="rounded-xl border border-line bg-white p-3 text-muted">{t.arEmpty}</p>}
          columns={[
            { key: "n", header: t.arName, primary: true, cell: (r) => `${r.name_bn} / ${r.name_en}` },
            { key: "k", header: t.arKey, cell: (r) => <code dir="ltr">{r.key}</code> },
            { key: "d", header: t.arDistrict, cell: (r) => r.district ?? "—" },
            { key: "s", header: t.arKind, cell: (r) => r.is_demo ? <Badge tone="warning">{t.capDemo}</Badge> : null },
            { key: "a", header: "", cell: (r) => <Button variant="secondary" type="button" onClick={() => pick(r)}>{t.arEdit}</Button> },
          ]}
        />
      )}
      {sel && (
        <form onSubmit={(e) => { e.preventDefault(); save.mutate(undefined); }} noValidate className="space-y-3 rounded-2xl border border-line bg-white p-4" aria-labelledby="ar-edit-h">
          <h3 id="ar-edit-h" className="text-lg font-semibold"><span dir="ltr">{sel.key}</span></h3>
          <div className="grid gap-3 md:grid-cols-3">
            <Input label={t.arNameBn} value={nameBn} maxLength={120} onChange={(e) => setNameBn(e.target.value)} />
            <Input label={t.arNameEn} dir="ltr" value={nameEn} maxLength={120} onChange={(e) => setNameEn(e.target.value)} />
            <Input label={t.arDistrict} value={district} maxLength={80} onChange={(e) => setDistrict(e.target.value)} />
          </div>
          <div className="flex flex-wrap gap-3">
            <Button type="submit" loading={save.isPending}>{t.acUserSave}</Button>
            <Button type="button" variant="danger" loading={save.isPending} onClick={() => save.mutate(false)}>{t.arRecClose}</Button>
            <Button type="button" variant="secondary" loading={save.isPending} onClick={() => save.mutate(true)}>{t.arReopen}</Button>
          </div>
          <p className="text-sm text-muted">{t.arBoundaryNote}</p>
          <p className="text-sm text-muted">{t.acAudited}</p>
        </form>
      )}
    </section>
  );
}

// ---- System health: one line per check, as the server reports it ----
export function HealthDetailPanel() { return wrap(<HealthDetailInner />); }
function HealthDetailInner() {
  const t = useT();
  const lang = useLang();
  const q = useQuery({ queryKey: ["admin", "system-health"], queryFn: fetchSystemHealth, retry: false, refetchOnWindowFocus: false });
  const rows = q.data ? Object.entries(q.data.checks).map(([k, v]) => ({ key: k, ...v })) : [];
  return (
    <section aria-labelledby="hd-h" className="space-y-3 rounded-2xl border border-line bg-white p-4">
      <h2 id="hd-h" className="jk-h2">{t.hdTitle}</h2>
      <p className="text-sm text-muted">{t.hdNote}</p>
      <LoadState q={q} t={t} />
      {q.data && (
        <>
          <p role="status">{t.hdChecked} {fmtDate(q.data.checked_at, lang)}</p>
          <Table<{ key: string; ok: boolean; detail?: string }>
            caption={t.hdTitle}
            rows={rows}
            rowKey={(r) => r.key}
            columns={[
              { key: "k", header: t.hdCheck, primary: true, cell: (r) => get(t, `hd_${r.key}`) },
              { key: "s", header: t.apState, cell: (r) => <Badge tone={r.ok ? "success" : "danger"} icon={r.ok ? "✓" : "!"}>{r.ok ? t.hdOk : t.hdProblem}</Badge> },
              { key: "d", header: t.apNote, cell: (r) => <span dir="ltr">{r.detail ?? ""}</span> },
            ]}
          />
        </>
      )}
      <Button variant="secondary" onClick={() => void q.refetch()} loading={q.isFetching}>{t.acHealthRecheck}</Button>
      <p className="text-sm text-muted">{t.hdAudited}</p>
    </section>
  );
}

// ---- Knowledge sources: add (with licence), refresh the fetch date, retire ----
export function KnowledgeSourcesPanel() { return wrap(<KnowledgeSourcesInner />); }
function KnowledgeSourcesInner() {
  const t = useT();
  const lang = useLang();
  const toast = useToast();
  const qc = useQueryClient();
  const list = useQuery({ queryKey: ["admin", "knowledge-sources"], queryFn: fetchKnowledgeSources });
  const [f, setF] = useState({ name: "", url: "", license: "", method: "manual" });
  const [shown, setShown] = useState(false);
  const [pending, setPending] = useState<string | null>(null);
  const done = () => { toast("success", t.acDone); void qc.invalidateQueries({ queryKey: ["admin", "knowledge-sources"] }); };
  const add = useMutation({ mutationFn: () => addSource(f), onSuccess: () => { done(); setF({ name: "", url: "", license: "", method: "manual" }); setShown(false); }, onError: (e) => toast("error", failText(t, e)) });
  const act = useMutation({ mutationFn: (a: { action: "refresh" | "retire"; id: string }) => sourceAction(a.action, a.id), onSuccess: () => { done(); setPending(null); }, onError: (e) => { toast("error", failText(t, e)); setPending(null); } });
  const bad = checkSource(f);
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setF({ ...f, [k]: e.target.value });
  return (
    <section aria-labelledby="ks-h" className="space-y-4">
      <h2 id="ks-h" className="jk-h2">{t.ksTitle}</h2>
      <p className="text-sm text-muted">{t.ksNote}</p>
      <LoadState q={list} t={t} />
      {list.data && (
        <Table<KnowledgeSource>
          caption={t.ksTitle}
          rows={list.data}
          rowKey={(r) => r.id}
          empty={<p className="rounded-xl border border-line bg-white p-3 text-muted">{t.ksEmpty}</p>}
          columns={[
            { key: "n", header: t.ksName, primary: true, cell: (r) => <>{r.name}{r.is_demo && <> <Badge tone="warning">{t.capDemo}</Badge></>}</> },
            { key: "l", header: t.ksLicense, cell: (r) => r.license_or_terms },
            { key: "f", header: t.ksFetched, nowrap: true, cell: (r) => r.fetched_at ? fmtDate(r.fetched_at, lang) : t.ksNever },
            { key: "s", header: t.apState, cell: (r) => <Badge tone={r.status === "active" ? "success" : "neutral"}>{get(t, `ks_${r.status}`)}</Badge> },
            { key: "a", header: "", cell: (r) => r.status === "retired" ? null : pending === r.id ? (
              <span className="flex flex-wrap items-center gap-2" role="group" aria-label={t.ksRetireConfirm}>
                <span className="text-sm">{t.ksRetireConfirm}</span>
                <Button variant="danger" type="button" loading={act.isPending} onClick={() => act.mutate({ action: "retire", id: r.id })}>{t.apConfirm}</Button>
                <Button variant="secondary" type="button" onClick={() => setPending(null)}>{t.apCancel}</Button>
              </span>
            ) : (
              <span className="flex flex-wrap gap-2">
                <Button variant="secondary" type="button" loading={act.isPending} onClick={() => act.mutate({ action: "refresh", id: r.id })}>{t.ksRefresh}</Button>
                <Button variant="secondary" type="button" onClick={() => setPending(r.id)}>{t.ksRetire}</Button>
              </span>
            ) },
          ]}
        />
      )}
      <form onSubmit={(e) => { e.preventDefault(); setShown(true); if (bad.length === 0) add.mutate(); }} noValidate className="space-y-3 rounded-2xl border border-line bg-white p-4" aria-labelledby="ks-add-h">
        <h3 id="ks-add-h" className="text-lg font-semibold">{t.ksAdd}</h3>
        <div className="grid gap-3 md:grid-cols-2">
          <Input label={t.ksName} value={f.name} error={shown && bad.includes("name") ? t.ksBadName : undefined} onChange={set("name")} />
          <Input label={t.ksUrl} type="url" inputMode="url" dir="ltr" value={f.url} error={shown && bad.includes("url") ? t.acBp_url : undefined} onChange={set("url")} />
          <Input label={t.ksLicense} hint={t.ksLicenseHint} value={f.license} error={shown && bad.includes("license") ? t.acBp_license : undefined} onChange={set("license")} />
          <Select label={t.ksMethod} value={f.method} onChange={set("method")} options={METHODS.map((m) => ({ value: m, label: get(t, `ksM_${m}`) }))} />
        </div>
        <Button type="submit" loading={add.isPending}>{t.ksAddGo}</Button>
        <p className="text-sm text-muted">{t.acAudited}</p>
      </form>
    </section>
  );
}

// ---- Demo data: load or clear sample rows, test environments only; the server refuses it in production ----
export function DemoDataPanel() { return wrap(<DemoDataInner />); }
function DemoDataInner() {
  const t = useT();
  const toast = useToast();
  const [ask, setAsk] = useState<"load" | "reset" | null>(null);
  const run = useMutation({
    mutationFn: (a: "load" | "reset") => demoAction(a),
    onSuccess: () => { toast("success", t.acDone); setAsk(null); },
    onError: (e) => { toast("error", e instanceof ApiError && e.status === 403 ? t.ddRefused : failText(t, e)); setAsk(null); },
  });
  return (
    <section aria-labelledby="dd-h" className="space-y-3 rounded-2xl border border-line bg-white p-4">
      <h2 id="dd-h" className="jk-h2">{t.ddTitle}</h2>
      <p className="text-muted">{t.ddNote}</p>
      <p className="rounded-xl border border-amber/60 bg-amber/10 p-3 text-sm">{t.ddProd}</p>
      {ask ? (
        <div role="group" aria-label={get(t, `ddConfirm_${ask}`)} className="space-y-2">
          <p>{get(t, `ddConfirm_${ask}`)}</p>
          <div className="flex flex-wrap gap-2">
            <Button variant="danger" type="button" loading={run.isPending} onClick={() => run.mutate(ask)}>{t.apConfirm}</Button>
            <Button variant="secondary" type="button" onClick={() => setAsk(null)}>{t.apCancel}</Button>
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap gap-2">
          <Button type="button" onClick={() => setAsk("load")}>{t.ddLoad}</Button>
          <Button type="button" variant="secondary" onClick={() => setAsk("reset")}>{t.ddReset}</Button>
        </div>
      )}
      {run.data && <pre role="status" aria-label={t.acKnowResult} dir="ltr" className="overflow-x-auto rounded-xl bg-slate-50 p-3 text-xs">{JSON.stringify(run.data, null, 2)}</pre>}
      <p className="text-sm text-muted">{t.acAudited}</p>
    </section>
  );
}
