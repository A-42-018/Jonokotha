"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useState } from "react";
import QueryProvider from "@/components/QueryProvider";
import Boundary from "@/components/office/ws/Boundary";
import Badge from "@/components/ui/Badge";
import Button from "@/components/ui/Button";
import Card from "@/components/ui/Card";
import { Checkbox } from "@/components/ui/Choice";
import Dialog from "@/components/ui/Dialog";
import Input from "@/components/ui/Input";
import Select from "@/components/ui/Select";
import Textarea from "@/components/ui/Textarea";
import { useToast } from "@/components/ui/Toast";
import { useLang } from "@/components/ui/useLang";
import { useT } from "@/components/ui/useT";
import { EMAIL_RE, isIsoDate } from "@/lib/admin-console-api";
import { ApiError } from "@/lib/api-client";
import { CATEGORIES } from "@/lib/categories";
import {
  addEngineerOffice, cancelInvitation, fetchSetup, inviteEngineer, officeKey, setEngineerOffice, setEngineerStatus,
  type AgencyRow, type Area, type EngineerAccount, type Setup,
} from "@/lib/engineer-offices-api";
import { fillNum, fmtDay } from "@/lib/format";
import type { Dict, Lang } from "@/lib/i18n";

/**
 * Setting up engineer offices: which agencies carry out work, who has an account in them, and inviting an engineer.
 * Administrator only; every change is one audited server call and the database refuses anyone else.
 */
export function EngineerOfficesPanel() {
  return <QueryProvider><Inner /></QueryProvider>;
}

const KEY = ["engineer-offices"];
const nameOf = (x: { name_bn: string; name_en: string }, lang: Lang) => (lang === "bn" ? x.name_bn : x.name_en);

function failText(t: Dict, e: unknown) {
  if (e instanceof ApiError && e.isNetwork) return t.owOffline;
  if (e instanceof ApiError && e.status === 403) return t.owNoAccessBody;
  if (e instanceof ApiError && e.fieldErrors?._ === "already_invited") return t.wkaAlreadyInvited;
  return t.wkaFailed;
}

/** One change: do it, say so, reload the list. */
function useChange<V, R = unknown>(fn: (v: V) => Promise<R>, onDone?: (r: R) => void) {
  const t = useT();
  const toast = useToast();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: (r) => { toast("success", t.wkaSaved); onDone?.(r); void qc.invalidateQueries({ queryKey: KEY }); },
    onError: (e) => toast("error", failText(t, e)),
  });
}

function Inner() {
  const t = useT();
  const q = useQuery({ queryKey: KEY, queryFn: fetchSetup, retry: false });
  return <Boundary q={q} emptyTitle={t.wkaNone}>{(d) => <Body d={d} />}</Boundary>;
}

function Body({ d }: { d: Setup }) {
  const t = useT();
  const offices = d.agencies.filter((a) => a.executes_work);
  return (
    <div className="space-y-5">
      <p role="note" className={`rounded-xl border p-3 text-sm ${d.enabled ? "border-line bg-white" : "border-amber/60 bg-amber/10"}`}>
        {d.enabled ? t.wkaOn : t.wkaOff} <Link href="/admin/flags" className="text-civic underline">{t.wkaFlagLink}</Link> (<code dir="ltr">work_orders</code>)
      </p>
      <section aria-labelledby="wka-list" className="space-y-3">
        <h2 id="wka-list" className="jk-h2">{t.wkaListTitle}</h2>
        {offices.length === 0 ? <p className="text-muted">{t.wkaNone}</p> : offices.map((a) => <Office key={a.id} a={a} areas={d.areas} />)}
      </section>
      <section aria-labelledby="wka-add" className="space-y-3">
        <h2 id="wka-add" className="jk-h2">{t.wkaAddTitle}</h2>
        <div className="grid items-start gap-4 xl:grid-cols-2">
          <FromDirectory rows={d.agencies.filter((a) => !a.executes_work)} />
          <NewOfficeForm taken={d.agencies.map((a) => a.key)} />
        </div>
      </section>
    </div>
  );
}

function Office({ a, areas }: { a: AgencyRow; areas: Area[] }) {
  const t = useT();
  const lang = useLang();
  const [ask, setAsk] = useState(false);
  const remove = useChange(() => setEngineerOffice(a.key, false), () => setAsk(false));
  const cancel = useChange((id: string) => cancelInvitation(id));
  const head = `wka-${a.key}`;
  return (
    <Card as="article" className="space-y-4">
      <div className="space-y-1">
        <h3 id={head} className="jk-h3">{nameOf(a, lang)}</h3>
        <p className="text-sm text-muted">{a.categories.map((c) => (t.cats as Record<string, string>)[c] ?? c).join(" · ")}</p>
        <p className="text-sm text-muted break-words">{t.wkaSource}: {a.source}{a.checked_at && <> · {t.wkaChecked}: {fmtDay(a.checked_at, lang)}</>}</p>
      </div>
      <div className="space-y-2">
        <h4 className="text-sm font-medium">{t.wkaAccounts}</h4>
        {a.accounts.length === 0
          ? <p className="text-sm text-muted">{t.wkaNoAccounts}</p>
          : <ul className="divide-y divide-line rounded-xl border border-line">{a.accounts.map((m) => <li key={m.id}><Account m={m} /></li>)}</ul>}
      </div>
      {a.invitations.length > 0 && (
        <div className="space-y-2">
          <h4 className="text-sm font-medium">{t.wkaInvites}</h4>
          <ul className="divide-y divide-line rounded-xl border border-line">
            {a.invitations.map((i) => (
              <li key={i.id} className="flex flex-wrap items-center justify-between gap-2 p-3 text-sm">
                <span className="min-w-0">
                  <span className="block break-all font-medium" dir="ltr">{i.email}</span>
                  <span className="text-muted">{i.area ? nameOf(i.area, lang) : ""} · {t.wkaExpires}: {fmtDay(i.expires_at, lang)}</span>
                </span>
                <Button variant="ghost" disabled={cancel.isPending} onClick={() => cancel.mutate(i.id)}>{t.wkaCancelInvite}</Button>
              </li>
            ))}
          </ul>
        </div>
      )}
      <InviteForm agencyId={a.id} areas={areas} />
      <div className="border-t border-line pt-3">
        <Button variant="ghost" onClick={() => setAsk(true)}>{t.wkaRemove}</Button>
        <Dialog open={ask} onClose={() => !remove.isPending && setAsk(false)} busy={remove.isPending} title={t.wkaRemoveTitle} description={t.wkaRemoveBody}
          actions={<><Button variant="ghost" disabled={remove.isPending} onClick={() => setAsk(false)}>{t.wkaCancel}</Button><Button variant="danger" loading={remove.isPending} onClick={() => remove.mutate(undefined)}>{t.wkaRemove}</Button></>} />
      </div>
    </Card>
  );
}

function Account({ m }: { m: EngineerAccount }) {
  const t = useT();
  const lang = useLang();
  const [ask, setAsk] = useState(false);
  const [reason, setReason] = useState("");
  const [err, setErr] = useState("");
  const off = m.status === "active";
  const change = useChange(() => setEngineerStatus(m.id, off ? "suspended" : "active", reason), () => { setAsk(false); setReason(""); });
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 p-3 text-sm">
      <span className="min-w-0">
        <span className="block break-words font-medium">{m.name ?? t.wkaNoName}</span>
        <span className="text-muted">{m.area ? nameOf(m.area, lang) : ""}</span>
      </span>
      <span className="flex items-center gap-2">
        <Badge tone={off ? "success" : "warning"}>{off ? t.wkaActive : t.wkaSuspended}</Badge>
        <Button variant="secondary" onClick={() => { setErr(""); setAsk(true); }}>{off ? t.wkaSuspend : t.wkaReactivate}</Button>
      </span>
      <Dialog open={ask} onClose={() => !change.isPending && setAsk(false)} busy={change.isPending} title={off ? t.wkaSuspendTitle : t.wkaReactivateTitle} description={off ? t.wkaSuspendBody : t.wkaReactivateBody}
        actions={<><Button variant="ghost" disabled={change.isPending} onClick={() => setAsk(false)}>{t.wkaCancel}</Button><Button loading={change.isPending} onClick={() => { if (reason.trim().length < 5) { setErr(t.wkaShort); return; } setErr(""); change.mutate(undefined); }}>{off ? t.wkaSuspend : t.wkaReactivate}</Button></>}>
        <Textarea label={t.wkaReason} rows={2} maxLength={300} value={reason} error={err || undefined} onChange={(e) => setReason(e.target.value)} />
      </Dialog>
    </div>
  );
}

function InviteForm({ agencyId, areas }: { agencyId: string; areas: Area[] }) {
  const t = useT();
  const lang = useLang();
  const [email, setEmail] = useState("");
  const [area, setArea] = useState(areas.length === 1 ? areas[0].key : "");
  const [err, setErr] = useState<{ email?: string; area?: string }>({});
  const [copied, setCopied] = useState(false);
  const send = useChange(() => inviteEngineer(email, area, agencyId), () => { setEmail(""); setCopied(false); });
  // Built in the browser so it points at the site the administrator is using. The code is shown once and never stored here.
  const link = send.data ? `${window.location.origin}/invite?token=${send.data.invite_token}` : "";
  return (
    <form noValidate className="space-y-3 border-t border-line pt-3" onSubmit={(e) => {
      e.preventDefault();
      const x = { email: EMAIL_RE.test(email.trim()) ? undefined : t.wkaEmailBad, area: area ? undefined : t.wkaAreaPick };
      setErr(x);
      if (!x.email && !x.area) send.mutate(undefined);
    }}>
      <h4 className="font-medium">{t.wkaInviteTitle}</h4>
      <div className="grid gap-3 sm:grid-cols-2">
        <Input label={t.wkaEmail} type="email" inputMode="email" autoComplete="off" value={email} error={err.email} onChange={(e) => setEmail(e.target.value)} />
        <Select label={t.wkaArea} placeholder={t.wkaAreaPick} value={area} error={err.area} onChange={(e) => setArea(e.target.value)} options={areas.map((x) => ({ value: x.key, label: nameOf(x, lang) }))} />
      </div>
      <Button type="submit" loading={send.isPending}>{t.wkaInvite}</Button>
      {send.data && (
        <div role="status" className="space-y-2 rounded-xl border border-line bg-slate-50 p-3 text-sm">
          <p className="font-medium">{t.wkaInviteDone}</p>
          <p>{send.data.emailed ? t.wkaInviteEmailed : t.wkaInviteNotEmailed}</p>
          <p>{t.wkaLink}: <code dir="ltr" className="break-all">{link}</code></p>
          <p>{t.wkaExpires}: {fmtDay(send.data.expires_at, lang)}</p>
          <Button variant="secondary" onClick={() => void navigator.clipboard?.writeText(link).then(() => setCopied(true), () => setCopied(false))}>{copied ? t.wkaCopied : t.wkaCopy}</Button>
        </div>
      )}
    </form>
  );
}

function FromDirectory({ rows }: { rows: AgencyRow[] }) {
  const t = useT();
  const lang = useLang();
  const [key, setKey] = useState("");
  const [err, setErr] = useState("");
  const [ask, setAsk] = useState(false);
  const make = useChange(() => setEngineerOffice(key, true), () => { setAsk(false); setKey(""); });
  const a = rows.find((r) => r.key === key);
  const has = a && (a.accounts.length > 0 || a.invitations.length > 0);
  return (
    <form noValidate className="space-y-3 jk-card p-4" aria-labelledby="wka-from" onSubmit={(e) => { e.preventDefault(); if (!a) { setErr(t.wkaAgencyBad); return; } setErr(""); setAsk(true); }}>
      <h3 id="wka-from" className="jk-h3">{t.wkaFromList}</h3>
      <Select label={t.wkaPick} placeholder={t.wkaPickNone} value={key} error={err || undefined} onChange={(e) => setKey(e.target.value)} options={rows.map((r) => ({ value: r.key, label: nameOf(r, lang) }))} />
      <Button type="submit" variant="secondary">{t.wkaMake}</Button>
      <Dialog open={ask} onClose={() => !make.isPending && setAsk(false)} busy={make.isPending} title={t.wkaMakeTitle} description={t.wkaMakeBody}
        actions={<><Button variant="ghost" disabled={make.isPending} onClick={() => setAsk(false)}>{t.wkaCancel}</Button><Button loading={make.isPending} onClick={() => make.mutate(undefined)}>{t.wkaMake}</Button></>}>
        {a && <p className="font-medium">{nameOf(a, lang)}</p>}
        {/* Accounts an office manager made earlier become engineer accounts: the administrator is told before agreeing. */}
        {has && <p role="alert" className="rounded-xl border border-amber/60 bg-amber/10 p-3 text-sm">{fillNum(t.wkaMakeExisting, { accounts: a.accounts.length, invites: a.invitations.length }, lang)}</p>}
      </Dialog>
    </form>
  );
}

function NewOfficeForm({ taken }: { taken: string[] }) {
  const t = useT();
  const empty = { name_bn: "", name_en: "", source: "", checked_at: "", contact_channel: "" };
  const [f, setF] = useState(empty);
  const [cats, setCats] = useState<string[]>([]);
  const [err, setErr] = useState<{ name?: string; cats?: string; source?: string; date?: string }>({});
  const add = useChange(
    () => addEngineerOffice({ key: officeKey(f.name_en), name_bn: f.name_bn.trim(), name_en: f.name_en.trim(), categories: cats, source: f.source.trim(), checked_at: f.checked_at, ...(f.contact_channel.trim() ? { contact_channel: f.contact_channel.trim() } : {}) }),
    () => { setF(empty); setCats([]); },
  );
  const set = (k: keyof typeof empty) => (e: React.ChangeEvent<HTMLInputElement>) => setF((s) => ({ ...s, [k]: e.target.value }));
  function submit(e: React.FormEvent) {
    e.preventDefault();
    const key = officeKey(f.name_en);
    const x = {
      // Saving an existing key would overwrite that agency, so it is refused here.
      name: !f.name_bn.trim() || !key ? t.wkaNameBad : taken.includes(key) ? t.wkaExists : undefined,
      cats: cats.length ? undefined : t.wkaCatsBad,
      source: f.source.trim().length >= 2 ? undefined : t.wkaSourceBad,
      date: isIsoDate(f.checked_at) ? undefined : t.wkaDateBad,
    };
    setErr(x);
    if (!x.name && !x.cats && !x.source && !x.date) add.mutate(undefined);
  }
  return (
    <form noValidate onSubmit={submit} className="space-y-3 jk-card p-4" aria-labelledby="wka-new">
      <h3 id="wka-new" className="jk-h3">{t.wkaNew}</h3>
      <p className="text-sm text-muted">{t.wkaNewLead}</p>
      <Input label={t.wkaNameBn} value={f.name_bn} maxLength={200} onChange={set("name_bn")} />
      <Input label={t.wkaNameEn} dir="ltr" value={f.name_en} maxLength={200} error={err.name} onChange={set("name_en")} />
      <fieldset className="space-y-1">
        <legend className="font-medium">{t.wkaCats}</legend>
        <div className="grid gap-x-3 sm:grid-cols-2">
          {CATEGORIES.map((c) => <Checkbox key={c} label={t.cats[c]} checked={cats.includes(c)} onChange={(e) => setCats((s) => (e.target.checked ? [...s, c] : s.filter((x) => x !== c)))} />)}
        </div>
        {err.cats && <p role="alert" className="text-sm text-danger">{err.cats}</p>}
      </fieldset>
      <Input label={t.wkaSourceField} value={f.source} maxLength={200} error={err.source} onChange={set("source")} />
      <Input label={t.wkaCheckedField} type="date" value={f.checked_at} max={new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Dhaka" }).format(new Date())} error={err.date} onChange={set("checked_at")} />
      <Input label={t.wkaContact} value={f.contact_channel} maxLength={300} optional onChange={set("contact_channel")} />
      <Button type="submit" loading={add.isPending}>{t.wkaAdd}</Button>
    </form>
  );
}
