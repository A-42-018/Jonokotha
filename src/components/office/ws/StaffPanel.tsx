"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import QueryProvider from "@/components/QueryProvider";
import Badge from "@/components/ui/Badge";
import Button from "@/components/ui/Button";
import Input from "@/components/ui/Input";
import Dialog from "@/components/ui/Dialog";
import Textarea from "@/components/ui/Textarea";
import Select from "@/components/ui/Select";
import { useToast } from "@/components/ui/Toast";
import { useLang } from "@/components/ui/useLang";
import { useT } from "@/components/ui/useT";
import { fmtDate } from "@/lib/format";
import { fetchInvitations, invite, MANAGER_INVITE_ROLES, revokeInvitation, type InviteRole } from "@/lib/office-workspace-api";
import { ApiError } from "@/lib/api-client";
import { fetchStaff, reasonTooShort, roleChoices, setStaffRole, setStaffStatus, type StaffList, type StaffMember, type StaffRole } from "@/lib/office-screens-api";
import { fillNum } from "@/lib/format";
import Boundary, { label, saveError } from "./Boundary";

export default function StaffPanel({ constituency, canInvite }: { constituency: string; canInvite: boolean }) {
  return <QueryProvider><Inner constituency={constituency} canInvite={canInvite} /></QueryProvider>;
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function Inner({ constituency, canInvite }: { constituency: string; canInvite: boolean }) {
  const t = useT();
  const lang = useLang();
  const toast = useToast();
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["office-invitations"], queryFn: fetchInvitations, retry: false });
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<InviteRole>("case_officer");
  const [err, setErr] = useState("");
  const [key, setKey] = useState(() => crypto.randomUUID());
  const refresh = () => { void qc.invalidateQueries({ queryKey: ["office-invitations"] }); };
  const send = useMutation({
    mutationFn: () => invite(email, constituency, role, key),
    onSuccess: () => { toast("success", t.owSaved); setEmail(""); setKey(crypto.randomUUID()); refresh(); },
    onError: (e) => toast("error", saveError(t, e)),
  });
  const revoke = useMutation({
    mutationFn: (id: string) => revokeInvitation(id),
    onSuccess: () => { toast("success", t.owSaved); refresh(); },
    onError: (e) => toast("error", saveError(t, e)),
  });
  return (
    <div className="space-y-4">
      {canInvite && <form noValidate className="grid gap-3 rounded-2xl border border-line bg-white p-4 sm:grid-cols-[1fr_14rem_auto] sm:items-end" onSubmit={(e) => { e.preventDefault(); if (!EMAIL.test(email.trim())) { setErr(t.owStaffEmailBad); return; } setErr(""); send.mutate(); }}>
        <Input label={t.owStaffEmail} type="email" dir="ltr" value={email} onChange={(e) => setEmail(e.target.value)} error={err || undefined} />
        <Select label={t.owStaffRole} value={role} onChange={(e) => setRole(e.target.value as InviteRole)} options={MANAGER_INVITE_ROLES.map((r) => ({ value: r, label: label(t, "owRole_", r) }))} />
        <Button type="submit" disabled={send.isPending}>{t.owStaffSend}</Button>
      </form>}
      <h2 className="jk-h2">{t.stfInviteTitle}</h2>
      <Boundary q={q} isEmpty={(d) => d.length === 0} emptyTitle={t.owStaffEmpty}>
        {(rows) => (
          <ul className="space-y-2">{rows.map((r) => (
            <li key={r.id} className="flex flex-wrap items-center gap-2 rounded-2xl border border-line bg-white p-3">
              <span dir="ltr" className="font-medium">{r.email}</span>
              <Badge>{label(t, "owRole_", r.office_role)}</Badge>
              <Badge tone="info">{label(t, "owInv_", r.status)}</Badge>
              <span className="text-sm text-muted">{t.owStaffExpires}: {fmtDate(r.expires_at, lang)}</span>
              {canInvite && r.status === "pending" && <Button variant="secondary" disabled={revoke.isPending} onClick={() => revoke.mutate(r.id)}>{t.owStaffRevoke}<span className="sr-only">: {r.email}</span></Button>}
            </li>
          ))}</ul>
        )}
      </Boundary>
      <Members constituency={constituency} />
    </div>
  );
}

/** Why the server refused, in words: the database sends a short token. Anything else is the general save error. */
function changeError(t: ReturnType<typeof useT>, e: unknown): string {
  if (e instanceof ApiError) {
    const tok = e.fieldErrors._ ?? Object.keys(e.fieldErrors)[0] ?? "";
    const key = tok === "same_role" || tok === "same_status" ? "stfErr_same" : `stfErr_${tok}`;
    const v = (t as unknown as Record<string, string>)[key];
    if (v) return v;
  }
  return saveError(t, e);
}

function Members({ constituency }: { constituency: string }) {
  const t = useT();
  const q = useQuery({ queryKey: ["office-staff", constituency], queryFn: () => fetchStaff(constituency), retry: false });
  return (
    <section aria-labelledby="stf-h" className="space-y-3">
      <h2 id="stf-h" className="jk-h2">{t.stfListTitle}</h2>
      <p className="text-sm text-muted">{t.stfListLead}</p>
      <Boundary q={q} isEmpty={(d) => d.members.length === 0} emptyTitle={t.stfEmpty}>
        {(d) => <ul className="space-y-2">{d.members.map((m) => <li key={m.id}><Member m={m} viewer={d.viewer} constituency={constituency} /></li>)}</ul>}
      </Boundary>
    </section>
  );
}

type Pending = { kind: "role"; role: StaffRole } | { kind: "status"; status: "active" | "suspended" };

function Member({ m, viewer, constituency }: { m: StaffMember; viewer: StaffList["viewer"]; constituency: string }) {
  const t = useT();
  const lang = useLang();
  const toast = useToast();
  const qc = useQueryClient();
  const choices = roleChoices(m, viewer);
  const [role, setRole] = useState<StaffRole | "">("");
  const [reason, setReason] = useState("");
  const [err, setErr] = useState("");
  const [ask, setAsk] = useState<Pending | null>(null);
  const run = useMutation({
    mutationFn: (p: Pending) => (p.kind === "role" ? setStaffRole(m.id, p.role, reason) : setStaffStatus(m.id, p.status, reason)),
    onSuccess: () => { toast("success", t.stfChanged); setAsk(null); setReason(""); setRole(""); void qc.invalidateQueries({ queryKey: ["office-staff", constituency] }); },
    onError: (e) => { toast("error", changeError(t, e)); setAsk(null); },
  });
  const start = (p: Pending) => { if (reasonTooShort(reason)) { setErr(t.stfReasonShort); return; } setErr(""); setAsk(p); };
  const suspended = m.status === "suspended";
  return (
    <article className="space-y-2 rounded-2xl border border-line bg-white p-3">
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-medium">{m.name ?? t.stfNoName}</span>
        {m.is_me && <Badge tone="info">{t.stfYou}</Badge>}
        <Badge>{label(t, "owRole_", m.office_role)}</Badge>
        <Badge tone={suspended ? "warning" : "success"}>{label(t, "stfStatus_", m.status)}</Badge>
        <span className="text-sm text-muted">{t.stfColSince}: {fmtDate(m.since, lang)}</span>
      </div>
      {m.is_me && <p className="text-sm text-muted">{t.stfOwn}</p>}
      {!m.is_me && !m.can_edit && <p className="text-sm text-muted">{t.stfProtected}</p>}
      {m.can_edit && (
        <div className="space-y-2">
          <Textarea label={t.stfReason} value={reason} onChange={(e) => setReason(e.target.value)} rows={2} maxLength={300} error={err || undefined} />
          {choices.length > 0 ? (
            <div className="flex flex-wrap items-end gap-2">
              <Select label={t.stfNewRole} value={role} onChange={(e) => setRole(e.target.value as StaffRole)} placeholder={t.stfNewRole} options={choices.map((r) => ({ value: r, label: label(t, "owRole_", r) }))} />
              <Button variant="secondary" disabled={!role || run.isPending} onClick={() => role && start({ kind: "role", role })}>{t.stfChangeRole}<span className="sr-only">: {m.name ?? ""}</span></Button>
            </div>
          ) : <p className="text-sm text-muted">{t.stfNoChoice}</p>}
          {m.office_role === "case_officer" && !m.has_agency && !viewer.is_admin && <p className="text-xs text-muted">{t.stfNeedAgency}</p>}
          <Button variant="secondary" disabled={run.isPending} onClick={() => start({ kind: "status", status: suspended ? "active" : "suspended" })}>{suspended ? t.stfReactivate : t.stfSuspend}<span className="sr-only">: {m.name ?? ""}</span></Button>
        </div>
      )}
      <Dialog open={ask !== null} onClose={() => !run.isPending && setAsk(null)} busy={run.isPending}
        title={ask?.kind === "role" ? t.stfConfirmRoleTitle : ask?.status === "active" ? t.stfConfirmReactTitle : t.stfConfirmSuspendTitle}
        description={ask?.kind === "role" ? fillNum(t.stfConfirmRoleBody, { from: label(t, "owRole_", m.office_role), to: label(t, "owRole_", ask.role) }, lang) : ask?.status === "active" ? t.stfConfirmReactBody : t.stfConfirmSuspendBody}
        actions={<><Button variant="ghost" disabled={run.isPending} onClick={() => setAsk(null)}>{t.cpCancel}</Button><Button loading={run.isPending} onClick={() => ask && run.mutate(ask)}>{ask?.kind === "role" ? t.stfChangeRole : ask?.status === "active" ? t.stfReactivate : t.stfSuspend}</Button></>} />
    </article>
  );
}
