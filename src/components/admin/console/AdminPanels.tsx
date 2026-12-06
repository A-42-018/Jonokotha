"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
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
import { ApiError } from "@/lib/api-client";
import { ALERT_KINDS, PRIORITIES, SLUG_RE, checkSla, fetchAccounts, fetchAlerts, fetchCategories, fetchFlags, fetchIntegrations, fetchSla, saveCategory, saveSla, setFlag, type AccountRow, type AlertEvent, type CategoryRow, type FlagRow, type IntegrationRow, type SlaRow } from "@/lib/admin-panels-api";
import { enforceBlock, fetchEnforcement, setEnforcement } from "@/lib/mfa-api";
import { fillNum, fmtDate, fmtNum } from "@/lib/format";
import type { Dict } from "@/lib/i18n";

// WP 16 (b) panels. Each shows what the server returns, says "no data yet" when it is empty, and never offers a control the server would refuse.
const wrap = (children: React.ReactNode) => <QueryProvider>{children}</QueryProvider>;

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

// ---- Reply-time targets: per area and category, editable, never a promise to citizens ----
export function SlaPanel() { return wrap(<SlaInner />); }
function SlaInner() {
  const t = useT();
  const lang = useLang();
  const toast = useToast();
  const qc = useQueryClient();
  const sla = useQuery({ queryKey: ["admin", "sla"], queryFn: fetchSla });
  const cats = useQuery({ queryKey: ["categories"], queryFn: fetchCategories });
  const [area, setArea] = useState("");
  const [category, setCategory] = useState("");
  const [ack, setAck] = useState("72");
  const [upd, setUpd] = useState("168");
  const [note, setNote] = useState("");
  const [err, setErr] = useState<{ ack?: string; update?: string; area?: string }>({});
  const save = useMutation({
    mutationFn: () => saveSla({ constituency: area, category, ack: Number(ack), update: Number(upd), note }),
    onSuccess: () => { toast("success", t.acDone); void qc.invalidateQueries({ queryKey: ["admin", "sla"] }); },
    onError: (e) => toast("error", failText(t, e)),
  });
  function submit(e: React.FormEvent) {
    e.preventDefault();
    const p = checkSla({ constituency: area, category, ack: Number(ack), update: Number(upd), note });
    const x = { ack: p.includes("ack") ? t.apSlaAckBad : undefined, update: p.includes("update") ? t.apSlaUpdBad : undefined, area: p.includes("area") ? t.apSlaAreaBad : undefined };
    setErr(x);
    if (p.length === 0) save.mutate();
  }
  return (
    <section aria-labelledby="ap-sla-h" className="space-y-4">
      <h2 id="ap-sla-h" className="jk-h2">{t.apSlaTitle}</h2>
      <p className="rounded-xl border border-amber/60 bg-amber/10 p-3 text-sm">{t.apSlaNotPromise}</p>
      <LoadState q={sla} t={t} />
      {sla.data && (
        <Table<SlaRow>
          caption={t.apSlaTitle}
          rows={sla.data}
          rowKey={(r) => r.id}
          empty={<p className="rounded-xl border border-line bg-white p-3 text-muted">{t.apSlaEmpty}</p>}
          columns={[
            { key: "scope", header: t.apSlaScope, primary: true, cell: (r) => `${r.constituency ?? t.apSlaAllAreas} / ${r.category ?? t.apSlaAllCats}` },
            { key: "ack", header: t.apSlaAck, nowrap: true, cell: (r) => fillNum(t.apHours, { n: r.ack_target_hours }, lang) },
            { key: "upd", header: t.apSlaUpd, nowrap: true, cell: (r) => fillNum(t.apHours, { n: r.update_target_hours }, lang) },
            { key: "note", header: t.apNote, cell: (r) => r.note ?? "" },
            { key: "edit", header: "", cell: (r) => <Button variant="ghost" type="button" onClick={() => { setArea(r.constituency ?? ""); setCategory(r.category ?? ""); setAck(String(r.ack_target_hours)); setUpd(String(r.update_target_hours)); setNote(r.note ?? ""); }}>{t.apEdit}</Button> },
          ]}
        />
      )}
      <form onSubmit={submit} noValidate className="space-y-3 rounded-2xl border border-line bg-white p-4" aria-labelledby="ap-sla-form">
        <h3 id="ap-sla-form" className="jk-h2">{t.apSlaFormTitle}</h3>
        <Select label={t.apSlaCategory} value={category} onChange={(e) => setCategory(e.target.value)} options={[{ value: "", label: t.apSlaAllCats }, ...(cats.data ?? []).filter((c) => c.is_active).map((c) => ({ value: c.slug, label: `${c.name_bn} / ${c.name_en}` }))]} />
        <Input label={t.apSlaArea} hint={t.apSlaAreaHint} dir="ltr" optional value={area} error={err.area} onChange={(e) => setArea(e.target.value)} />
        <Input label={t.apSlaAck} hint={t.apSlaAckHint} inputMode="numeric" dir="ltr" value={ack} error={err.ack} onChange={(e) => setAck(e.target.value)} />
        <Input label={t.apSlaUpd} hint={t.apSlaUpdHint} inputMode="numeric" dir="ltr" value={upd} error={err.update} onChange={(e) => setUpd(e.target.value)} />
        <Input label={t.apNote} optional maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} />
        <Button type="submit" loading={save.isPending}>{t.acUserSave}</Button>
      </form>
    </section>
  );
}

// ---- Category list: add, rename, retire (never deleted) ----
export function CategoriesPanel() { return wrap(<CategoriesInner />); }
function CategoriesInner() {
  const t = useT();
  const toast = useToast();
  const qc = useQueryClient();
  const cats = useQuery({ queryKey: ["categories"], queryFn: fetchCategories });
  const blank = { slug: "", name_bn: "", name_en: "", parent: "", priority: "normal", active: true };
  const [f, setF] = useState(blank);
  const [editing, setEditing] = useState(false);
  const [err, setErr] = useState<{ slug?: string; bn?: string; en?: string }>({});
  const save = useMutation({
    mutationFn: () => saveCategory(f),
    onSuccess: () => { toast("success", t.acDone); setF(blank); setEditing(false); void qc.invalidateQueries({ queryKey: ["categories"] }); },
    onError: (e) => toast("error", failText(t, e)),
  });
  function submit(e: React.FormEvent) {
    e.preventDefault();
    const x = { slug: SLUG_RE.test(f.slug) ? undefined : t.apCatSlugBad, bn: f.name_bn.trim() ? undefined : t.apCatNameBad, en: f.name_en.trim() ? undefined : t.apCatNameBad };
    setErr(x);
    if (!x.slug && !x.bn && !x.en) save.mutate();
  }
  return (
    <section aria-labelledby="ap-cat-h" className="space-y-4">
      <h2 id="ap-cat-h" className="jk-h2">{t.apCatTitle}</h2>
      <p className="text-sm text-muted">{t.apCatNote}</p>
      <LoadState q={cats} t={t} />
      {cats.data && (
        <Table<CategoryRow>
          caption={t.apCatTitle}
          rows={cats.data}
          rowKey={(r) => r.slug}
          empty={<p className="rounded-xl border border-line bg-white p-3 text-muted">{t.apCatEmpty}</p>}
          columns={[
            { key: "name", header: t.apCatName, primary: true, cell: (r) => `${r.name_bn} / ${r.name_en}` },
            { key: "slug", header: t.apCatSlug, cell: (r) => <code dir="ltr">{r.slug}</code> },
            { key: "prio", header: t.apCatPriority, cell: (r) => (t as unknown as Record<string, string>)[`apPrio_${r.default_priority}`] ?? r.default_priority },
            { key: "state", header: t.apState, cell: (r) => <Badge tone={r.is_active ? "success" : "neutral"}>{r.is_active ? t.apActive : t.apRetired}</Badge> },
            { key: "edit", header: "", cell: (r) => <Button variant="ghost" type="button" onClick={() => { setF({ slug: r.slug, name_bn: r.name_bn, name_en: r.name_en, parent: r.parent ?? "", priority: r.default_priority, active: r.is_active }); setEditing(true); }}>{t.apEdit}</Button> },
          ]}
        />
      )}
      <form onSubmit={submit} noValidate className="space-y-3 rounded-2xl border border-line bg-white p-4" aria-labelledby="ap-cat-form">
        <h3 id="ap-cat-form" className="jk-h2">{editing ? t.apCatEditTitle : t.apCatAddTitle}</h3>
        <Input label={t.apCatSlug} hint={t.apCatSlugHint} dir="ltr" value={f.slug} disabled={editing} error={err.slug} onChange={(e) => setF({ ...f, slug: e.target.value })} />
        <Input label={t.apCatNameBn} value={f.name_bn} maxLength={80} error={err.bn} onChange={(e) => setF({ ...f, name_bn: e.target.value })} />
        <Input label={t.apCatNameEn} dir="ltr" value={f.name_en} maxLength={80} error={err.en} onChange={(e) => setF({ ...f, name_en: e.target.value })} />
        <Select label={t.apCatParent} value={f.parent} onChange={(e) => setF({ ...f, parent: e.target.value })} options={[{ value: "", label: t.apCatNoParent }, ...(cats.data ?? []).filter((c) => c.slug !== f.slug).map((c) => ({ value: c.slug, label: `${c.name_bn} / ${c.name_en}` }))]} />
        <Select label={t.apCatPriority} value={f.priority} onChange={(e) => setF({ ...f, priority: e.target.value })} options={PRIORITIES.map((p) => ({ value: p, label: (t as unknown as Record<string, string>)[`apPrio_${p}`] }))} />
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" className="size-5" checked={f.active} onChange={(e) => setF({ ...f, active: e.target.checked })} />{t.apCatActive}</label>
        <div className="flex flex-wrap gap-2">
          <Button type="submit" loading={save.isPending}>{t.acUserSave}</Button>
          {editing && <Button type="button" variant="secondary" onClick={() => { setF(blank); setEditing(false); setErr({}); }}>{t.apCancel}</Button>}
        </div>
      </form>
    </section>
  );
}

// ---- Feature switches: the list is read first; a change needs a second tap and leaves an audit row ----
export function FlagsPanel() { return wrap(<FlagsInner />); }
function FlagsInner() {
  const t = useT();
  const lang = useLang();
  const toast = useToast();
  const qc = useQueryClient();
  const flags = useQuery({ queryKey: ["admin", "flags"], queryFn: fetchFlags });
  const [pending, setPending] = useState<{ key: string; to: boolean } | null>(null);
  const change = useMutation({
    mutationFn: (p: { key: string; to: boolean }) => setFlag(p.key, p.to),
    onSuccess: () => { toast("success", t.acDone); setPending(null); void qc.invalidateQueries({ queryKey: ["admin", "flags"] }); },
    onError: (e) => { toast("error", failText(t, e)); setPending(null); },
  });
  const status = (s: string) => (t as unknown as Record<string, string>)[`apStatus_${s}`] ?? s;
  return (
    <section aria-labelledby="ap-flag-h" className="space-y-4">
      <h2 id="ap-flag-h" className="jk-h2">{t.apFlagsTitle}</h2>
      <p className="text-sm text-muted">{t.apFlagsNote}</p>
      <LoadState q={flags} t={t} />
      {flags.data && (
        <Table<FlagRow>
          caption={t.apFlagsTitle}
          rows={flags.data}
          rowKey={(r) => r.key}
          empty={<p className="rounded-xl border border-line bg-white p-3 text-muted">{t.apFlagsEmpty}</p>}
          columns={[
            { key: "key", header: t.apFlagKey, primary: true, cell: (r) => <code dir="ltr">{r.key}</code> },
            { key: "on", header: t.apState, cell: (r) => <Badge tone={r.enabled ? "success" : "neutral"}>{r.enabled ? t.apOn : t.apOff}</Badge> },
            { key: "st", header: t.apFlagLabel, cell: (r) => <Badge tone={r.data_status === "live" ? "success" : "warning"}>{status(r.data_status)}</Badge> },
            { key: "desc", header: t.apNote, cell: (r) => r.description ?? "" },
            { key: "at", header: t.apChanged, nowrap: true, cell: (r) => fmtDate(r.updated_at, lang) },
            { key: "act", header: "", cell: (r) => pending?.key === r.key ? (
              <span className="flex flex-wrap items-center gap-2" role="group" aria-label={fillNum(t.apFlagConfirm, { key: r.key, state: pending.to ? t.apOn : t.apOff }, lang)}>
                <span className="text-sm">{fillNum(t.apFlagConfirm, { key: r.key, state: pending.to ? t.apOn : t.apOff }, lang)}</span>
                <Button variant="danger" type="button" loading={change.isPending} onClick={() => change.mutate(pending)}>{t.apConfirm}</Button>
                <Button variant="secondary" type="button" onClick={() => setPending(null)}>{t.apCancel}</Button>
              </span>
            ) : <Button variant="secondary" type="button" onClick={() => setPending({ key: r.key, to: !r.enabled })}>{r.enabled ? t.apTurnOff : t.apTurnOn}</Button> },
          ]}
        />
      )}
    </section>
  );
}

// ---- Integrations: which providers are switched on and whether a key is set. Never the key. Read only. ----
export function IntegrationsPanel() { return wrap(<IntegrationsInner />); }
function IntegrationsInner() {
  const t = useT();
  const lang = useLang();
  const list = useQuery({ queryKey: ["admin", "integrations"], queryFn: fetchIntegrations });
  return (
    <section aria-labelledby="ap-int-h" className="space-y-4">
      <h2 id="ap-int-h" className="jk-h2">{t.apIntTitle}</h2>
      <p className="text-sm text-muted">{t.apIntNote}</p>
      <LoadState q={list} t={t} />
      {list.data && (
        <Table<IntegrationRow>
          caption={t.apIntTitle}
          rows={list.data}
          rowKey={(r) => r.provider}
          empty={<p className="rounded-xl border border-line bg-white p-3 text-muted">{t.apIntEmpty}</p>}
          columns={[
            { key: "p", header: t.apIntProvider, primary: true, cell: (r) => <code dir="ltr">{r.provider}</code> },
            { key: "on", header: t.apState, cell: (r) => <Badge tone={r.enabled ? "success" : "neutral"}>{r.enabled ? t.apOn : t.apOff}</Badge> },
            { key: "key", header: t.apIntKey, cell: (r) => r.key_present === null ? t.apIntNoKey : r.key_present ? <Badge tone="success">{t.apIntKeySet}</Badge> : <Badge tone="warning">{t.apIntKeyMissing}</Badge> },
            { key: "note", header: t.apNote, cell: (r) => r.note ?? "" },
            { key: "at", header: t.apChanged, nowrap: true, cell: (r) => fmtDate(r.updated_at, lang) },
          ]}
        />
      )}
    </section>
  );
}

// ---- Two-step sign-in enforcement: the switch. Recovery codes first; the database refuses a switch that would lock everyone out ----
export function EnforcementPanel() { return wrap(<EnforcementInner />); }
function EnforcementInner() {
  const t = useT();
  const lang = useLang();
  const toast = useToast();
  const qc = useQueryClient();
  const st = useQuery({ queryKey: ["admin", "mfa"], queryFn: fetchEnforcement });
  const [reason, setReason] = useState("");
  const [err, setErr] = useState("");
  const [asking, setAsking] = useState(false);
  const sw = useMutation({
    mutationFn: (enabled: boolean) => setEnforcement(enabled, reason),
    onSuccess: () => { toast("success", t.acDone); setReason(""); setAsking(false); void qc.invalidateQueries({ queryKey: ["admin", "mfa"] }); },
    onError: (e) => {
      setAsking(false);
      const rule = e instanceof ApiError ? e.fieldErrors._ : undefined;
      toast("error", rule === "no_recovery_codes" ? t.apMfaBlock_codes : rule === "no_usable_admin" ? t.apMfaBlock_noAdmin : rule === "last_admin" ? t.apMfaLastAdmin : failText(t, e));
    },
  });
  const s = st.data;
  const block = s ? enforceBlock(s) : null;
  const turningOn = s ? !s.enforced : true;
  function start(e: React.FormEvent) {
    e.preventDefault();
    if (reason.trim().length < 5) { setErr(t.acNeedReason); return; }
    setErr(""); setAsking(true);
  }
  return (
    <section aria-labelledby="ap-mfa-h" className="space-y-4">
      <h2 id="ap-mfa-h" className="jk-h2">{t.apMfaTitle}</h2>
      <p className="text-sm text-muted">{t.apMfaLead}</p>
      <LoadState q={st} t={t} />
      {s && (
        <div className="space-y-3 rounded-2xl border border-line bg-white p-4">
          <p><Badge tone={s.enforced ? "success" : "warning"}>{s.enforced ? t.apMfaOn : t.apMfaOff}</Badge></p>
          <ul className="list-disc space-y-1 ps-5 text-sm">
            <li>{fillNum(t.apMfaAdmins, { n: s.admins_with_authenticator, all: s.active_admins }, lang)}</li>
            <li>{fillNum(t.apMfaMyCodes, { n: s.my_recovery_codes }, lang)}</li>
            <li>{s.my_session_two_step ? t.apMfaMySessionYes : t.apMfaMySessionNo}</li>
          </ul>
          <p><Link href="/mfa?next=%2Fadmin%2Fsecurity" className="inline-flex min-h-11 items-center text-civic underline">{t.apMfaCodesLink}</Link></p>
          {turningOn && block && <p role="status" className="rounded-lg border border-amber/60 bg-amber/10 p-3 text-sm">{(t as unknown as Record<string, string>)[`apMfaBlock_${block}`]}</p>}
          {!(turningOn && block) && (
            <form onSubmit={start} noValidate className="space-y-3">
              <Input label={t.acUserReason} hint={t.acUserReasonHint} maxLength={300} value={reason} error={err} onChange={(e) => setReason(e.target.value)} />
              {!asking && <Button type="submit" variant={turningOn ? "primary" : "danger"}>{turningOn ? t.apMfaTurnOn : t.apMfaTurnOff}</Button>}
              {asking && (
                <div role="group" aria-label={t.apMfaConfirm} className="space-y-2 rounded-xl border border-danger bg-white p-3">
                  <p className="text-sm">{turningOn ? t.apMfaConfirmOn : t.apMfaConfirmOff}</p>
                  <div className="flex flex-wrap gap-2">
                    <Button type="button" variant="danger" loading={sw.isPending} onClick={() => sw.mutate(turningOn)}>{t.apConfirm}</Button>
                    <Button type="button" variant="secondary" onClick={() => setAsking(false)}>{t.apCancel}</Button>
                  </div>
                </div>
              )}
            </form>
          )}
        </div>
      )}
    </section>
  );
}

// ---- User list: id, name, role, status (no email). Each read is audited by the database. ----
export function UserListPanel() { return wrap(<UserListInner />); }
function UserListInner() {
  const t = useT();
  const lang = useLang();
  const [role, setRole] = useState("");
  const [status, setStatus] = useState("");
  const q = useQuery({ queryKey: ["admin", "accounts", role, status], queryFn: () => fetchAccounts(role, status) });
  const get = (k: string) => (t as unknown as Record<string, string>)[k] ?? k;
  return (
    <section aria-labelledby="ap-ul-h" className="space-y-4">
      <h2 id="ap-ul-h" className="jk-h2">{t.acUsersListTitle}</h2>
      <p className="text-sm text-muted">{t.apUlNote}</p>
      <div className="grid gap-3 sm:grid-cols-2">
        <Select label={t.acUserRole} value={role} onChange={(e) => setRole(e.target.value)} options={[{ value: "", label: t.apAll }, ...["citizen", "staff", "moderator", "admin"].map((r) => ({ value: r, label: get(`acRole_${r}`) }))]} />
        <Select label={t.acUserStatus} value={status} onChange={(e) => setStatus(e.target.value)} options={[{ value: "", label: t.apAll }, ...["active", "suspended", "deleted"].map((s) => ({ value: s, label: get(`apAcc_${s}`) }))]} />
      </div>
      <LoadState q={q} t={t} />
      {q.data && (
        <Table<AccountRow>
          caption={t.acUsersListTitle}
          rows={q.data}
          rowKey={(r) => r.id}
          empty={<p className="rounded-xl border border-line bg-white p-3 text-muted">{t.apUlEmpty}</p>}
          columns={[
            { key: "n", header: t.apUlName, primary: true, cell: (r) => r.display_name ?? "" },
            { key: "id", header: t.acUserId, cell: (r) => <code dir="ltr" className="break-all select-all text-xs">{r.id}</code> },
            { key: "role", header: t.acUserRole, cell: (r) => get(`acRole_${r.role}`) },
            { key: "st", header: t.acUserStatus, cell: (r) => <Badge tone={r.account_status === "active" ? "success" : "warning"}>{get(`apAcc_${r.account_status}`)}</Badge> },
            { key: "off", header: t.apUlOffice, cell: (r) => r.office_roles.map((o) => get(`acInvRole_${o}`)).join(", ") },
            { key: "at", header: t.apUlJoined, nowrap: true, cell: (r) => fmtDate(r.created_at, lang) },
          ]}
        />
      )}
    </section>
  );
}

// ---- Security alerts: counts by kind and the latest events. Read only; IPs are salted hashes on the server. ----
export function AlertsPanel() { return wrap(<AlertsInner />); }
function AlertsInner() {
  const t = useT();
  const lang = useLang();
  const [kind, setKind] = useState("");
  const q = useQuery({ queryKey: ["admin", "alerts", kind], queryFn: () => fetchAlerts(kind, 24) });
  const get = (k: string) => (t as unknown as Record<string, string>)[k] ?? k;
  return (
    <section aria-labelledby="ap-al-h" className="space-y-4">
      <h2 id="ap-al-h" className="jk-h2">{t.acSecAlertsT}</h2>
      <p className="text-sm text-muted">{t.apAlNote}</p>
      <Select label={t.apAlKind} value={kind} onChange={(e) => setKind(e.target.value)} options={[{ value: "", label: t.apAll }, ...ALERT_KINDS.map((k) => ({ value: k, label: get(`apAl_${k}`) }))]} />
      <LoadState q={q} t={t} />
      {q.data && (
        <>
          <ul className="flex flex-wrap gap-2" aria-label={t.apAlCounts}>
            {ALERT_KINDS.map((k) => <li key={k}><Badge tone="neutral">{get(`apAl_${k}`)}: {fmtNum(q.data.summary[k] ?? 0, lang)}</Badge></li>)}
          </ul>
          <Table<AlertEvent>
            caption={t.acSecAlertsT}
            rows={q.data.events}
            rowKey={(r) => r.id}
            empty={<p className="rounded-xl border border-line bg-white p-3 text-muted">{t.apAlEmpty}</p>}
            columns={[
              { key: "at", header: t.apAlTime, nowrap: true, primary: true, cell: (r) => fmtDate(r.created_at, lang) },
              { key: "k", header: t.apAlKind, cell: (r) => get(`apAl_${r.kind}`) },
              { key: "r", header: t.apAlRoute, cell: (r) => <code dir="ltr" className="break-all text-xs">{r.route ?? ""}</code> },
            ]}
          />
        </>
      )}
    </section>
  );
}
