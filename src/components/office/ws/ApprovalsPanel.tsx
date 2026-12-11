"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import QueryProvider from "@/components/QueryProvider";
import Badge from "@/components/ui/Badge";
import Button from "@/components/ui/Button";
import Dialog from "@/components/ui/Dialog";
import Textarea from "@/components/ui/Textarea";
import { useToast } from "@/components/ui/Toast";
import { useLang } from "@/components/ui/useLang";
import { useT } from "@/components/ui/useT";
import { fmtDate } from "@/lib/format";
import { approvalChangeEntries } from "@/lib/mp-works-api";
import { decideApprovalRequest, fetchApprovalQueue, fetchApprovalState, rejectNeedsReason, setApprovalRequired, type ApprovalItem, type ApprovalState } from "@/lib/office-screens-api";
import Boundary, { label, saveError } from "./Boundary";

/** The approval queue (announcements, public replies, project changes) and the MP approval switch. The database decides who may decide or switch. */
export default function ApprovalsPanel({ constituency }: { constituency: string }) {
  return <QueryProvider><Inner constituency={constituency} /></QueryProvider>;
}

function Inner({ constituency }: { constituency: string }) {
  const t = useT();
  const st = useQuery({ queryKey: ["approval-state", constituency], queryFn: () => fetchApprovalState(constituency), retry: false });
  const q = useQuery({ queryKey: ["approval-queue", constituency], queryFn: () => fetchApprovalQueue(constituency), retry: false });
  return (
    <div className="space-y-4">
      <Boundary q={st} emptyTitle={t.peMpUnavailable}>{(s) => <Switch constituency={constituency} s={s} />}</Boundary>
      <Boundary q={q} isEmpty={(d) => d.length === 0} emptyTitle={t.apNone}>
        {(rows) => {
          const can = st.data?.can_decide ?? false;
          const pending = rows.filter((r) => r.status === "pending"), done = rows.filter((r) => r.status !== "pending");
          return (
            <>
              <section aria-labelledby="ap-wait" className="space-y-3"><h2 id="ap-wait" className="jk-h2">{t.apWaiting}</h2>
                {pending.length === 0 ? <p className="text-muted">{t.apNone}</p> : <ul className="space-y-3">{pending.map((r) => <li key={r.id}><Request r={r} can={can} constituency={constituency} /></li>)}</ul>}
              </section>
              <section aria-labelledby="ap-done" className="space-y-3"><h2 id="ap-done" className="jk-h2">{t.apDecided}</h2>
                {done.length === 0 ? <p className="text-muted">{t.apNoneDecided}</p> : <ul className="space-y-3">{done.map((r) => <li key={r.id}><Request r={r} can={false} constituency={constituency} /></li>)}</ul>}
              </section>
            </>
          );
        }}
      </Boundary>
    </div>
  );
}

function Switch({ constituency, s }: { constituency: string; s: ApprovalState }) {
  const t = useT();
  const toast = useToast();
  const qc = useQueryClient();
  const [ask, setAsk] = useState(false);
  const m = useMutation({
    mutationFn: () => setApprovalRequired(constituency, !s.required),
    onSuccess: () => { toast("success", t.apSwitchSaved); setAsk(false); void qc.invalidateQueries({ queryKey: ["approval-state", constituency] }); },
    onError: (e) => toast("error", saveError(t, e)),
  });
  const text = s.required && !s.mp_active ? t.apSwitchNoMp : s.required ? t.apSwitchOn : t.apSwitchOff;
  return (
    <section aria-labelledby="ap-sw" className="space-y-2 rounded-2xl border border-line bg-white p-4">
      <h2 id="ap-sw" className="jk-h2">{t.apSwitchTitle}</h2>
      <p>{text}</p>
      {s.can_switch ? <Button variant="secondary" onClick={() => setAsk(true)}>{s.required ? t.apSwTurnOff : t.apSwTurnOn}</Button> : <p className="text-sm text-muted">{t.apSwitchOnlyMp}</p>}
      <Dialog open={ask} onClose={() => !m.isPending && setAsk(false)} busy={m.isPending} title={s.required ? t.apConfirmOffTitle : t.apConfirmOnTitle} description={s.required ? t.apConfirmOffBody : t.apConfirmOnBody}
        actions={<><Button variant="ghost" disabled={m.isPending} onClick={() => setAsk(false)}>{t.cpCancel}</Button><Button loading={m.isPending} onClick={() => m.mutate()}>{s.required ? t.apSwTurnOff : t.apSwTurnOn}</Button></>} />
    </section>
  );
}

function Request({ r, can, constituency }: { r: ApprovalItem; can: boolean; constituency: string }) {
  const t = useT();
  const lang = useLang();
  const toast = useToast();
  const qc = useQueryClient();
  const [note, setNote] = useState("");
  const [err, setErr] = useState("");
  const [ask, setAsk] = useState(false);
  const decide = useMutation({
    mutationFn: (d: "approve" | "reject") => decideApprovalRequest(r.id, d, note),
    onSuccess: () => { toast("success", t.apDecisionSaved); setAsk(false); void qc.invalidateQueries({ queryKey: ["approval-queue", constituency] }); void qc.invalidateQueries({ queryKey: ["approval-state", constituency] }); },
    onError: (e) => toast("error", saveError(t, e)),
  });
  return (
    <article className="space-y-2 rounded-2xl border border-line bg-white p-4">
      <div className="flex flex-wrap items-center gap-2">
        <Badge tone="info">{label(t, "apType_", r.target_type)}</Badge>
        <Badge tone={r.status === "approved" ? "success" : r.status === "rejected" ? "danger" : "warning"}>{label(t, "apStatus_", r.status)}</Badge>
        <span className="text-sm text-muted" dir="ltr">{r.target_ref}</span>
        <span className="text-sm text-muted">{t.apAsked}: {fmtDate(r.requested_at, lang)}</span>
        {r.mine && <Badge>{t.apMine}</Badge>}
      </div>
      {r.title && <h3 className="font-medium">{r.title}</h3>}
      {r.body && <p className="whitespace-pre-wrap text-sm">{r.body}</p>}
      {approvalChangeEntries(r.change).length > 0 && (
        <div className="text-sm"><p className="font-medium">{t.apChange}</p>
          <ul>{approvalChangeEntries(r.change).map(([k, v]) => <li key={k}>{label(t, "apF_", k)}: {k === "work_kind" ? label(t, "plkKind_", v) : k === "kind" ? label(t, "aeoKind_", v) : v}</li>)}</ul></div>
      )}
      {r.status !== "pending" && r.decided_at && <p className="text-sm text-muted">{t.apDecidedOn}: {fmtDate(r.decided_at, lang)}{r.decision_note ? ` · ${t.apDecNote}: ${r.decision_note}` : ""}</p>}
      {r.status === "pending" && (can ? (
        <div className="space-y-2">
          <Textarea label={t.apReason} value={note} onChange={(e) => setNote(e.target.value)} rows={2} maxLength={500} optional error={err || undefined} />
          <div className="flex flex-wrap gap-2">
            <Button onClick={() => setAsk(true)}>{t.apApprove}</Button>
            <Button variant="secondary" disabled={decide.isPending} onClick={() => { if (rejectNeedsReason(note)) { setErr(t.apReasonShort); return; } setErr(""); decide.mutate("reject"); }}>{t.apSendReject}</Button>
          </div>
          <Dialog open={ask} onClose={() => !decide.isPending && setAsk(false)} busy={decide.isPending} title={t.apApproveTitle} description={t.apApproveBody}
            actions={<><Button variant="ghost" disabled={decide.isPending} onClick={() => setAsk(false)}>{t.cpCancel}</Button><Button loading={decide.isPending} onClick={() => decide.mutate("approve")}>{t.apApprove}</Button></>} />
        </div>
      ) : <p className="text-sm text-muted">{t.apOnlyMp}</p>)}
    </article>
  );
}
