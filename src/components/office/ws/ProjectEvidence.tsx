"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useState } from "react";
import Button from "@/components/ui/Button";
import Input from "@/components/ui/Input";
import Textarea from "@/components/ui/Textarea";
import { useToast } from "@/components/ui/Toast";
import { useLang } from "@/components/ui/useLang";
import { useT } from "@/components/ui/useT";
import { fillNum, fmtDate } from "@/lib/format";
import { addEvidence, evidenceLinkOk, fetchApprovalQueue, fetchApprovalState, fetchEvidence, REASON_MIN } from "@/lib/office-screens-api";
import Boundary, { saveError } from "./Boundary";

/** (d) Written evidence that a project is done (office only, nothing published) and what the MP approval switch means for this project. */
export function EvidencePanel({ projectRef }: { projectRef: string }) {
  const t = useT();
  const lang = useLang();
  const toast = useToast();
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["project-evidence", projectRef], queryFn: () => fetchEvidence(projectRef), retry: false });
  const [note, setNote] = useState("");
  const [url, setUrl] = useState("");
  const [err, setErr] = useState<{ note?: string; url?: string }>({});
  const add = useMutation({
    mutationFn: () => addEvidence(projectRef, note, url),
    onSuccess: () => { toast("success", t.owSaved); setNote(""); setUrl(""); void qc.invalidateQueries({ queryKey: ["project-evidence", projectRef] }); },
    onError: (e) => toast("error", saveError(t, e)),
  });
  return (
    <section aria-label={t.peEvTitle} className="space-y-2 border-t border-line pt-3">
      <h3 className="font-medium">{t.peEvTitle}</h3>
      <p className="text-sm text-muted">{t.peEvLead}</p>
      <Boundary q={q} isEmpty={(d) => d.length === 0} emptyTitle={t.peEvNone}>
        {(rows) => <ul className="space-y-1 text-sm">{rows.map((e) => (
          <li key={e.id}>{e.note} <span className="text-muted">({fmtDate(e.created_at, lang)})</span>{e.url && <> <a href={e.url} target="_blank" rel="noopener noreferrer" className="text-civic underline">{t.peEvOpen}</a></>}</li>
        ))}</ul>}
      </Boundary>
      <form className="space-y-2" noValidate onSubmit={(e) => {
        e.preventDefault();
        const x: { note?: string; url?: string } = {};
        if (note.trim().length < REASON_MIN) x.note = t.peEvNote;
        if (!evidenceLinkOk(url)) x.url = t.peEvLinkBad;
        setErr(x);
        if (!x.note && !x.url) add.mutate();
      }}>
        <Textarea label={t.peEvNote} value={note} onChange={(e) => setNote(e.target.value)} rows={2} maxLength={500} error={err.note} />
        <Input label={t.peEvLink} dir="ltr" value={url} onChange={(e) => setUrl(e.target.value)} maxLength={500} optional error={err.url} hint={t.peEvNoFiles} />
        <Button type="submit" variant="secondary" disabled={add.isPending}>{t.peEvAdd}</Button>
      </form>
      <p className="text-xs text-muted">{t.peEvOnlyPublish}</p>
    </section>
  );
}

export function ProjectApproval({ constituency, projectRef }: { constituency: string; projectRef: string }) {
  const t = useT();
  const lang = useLang();
  const st = useQuery({ queryKey: ["approval-state", constituency], queryFn: () => fetchApprovalState(constituency), retry: false });
  const q = useQuery({ queryKey: ["approval-queue", constituency, "pending"], queryFn: () => fetchApprovalQueue(constituency, "pending"), retry: false });
  const n = (q.data ?? []).filter((r) => r.target_type === "project_change" && r.target_ref === projectRef).length;
  const s = st.data;
  return (
    <section aria-label={t.peMpTitle} className="space-y-1 border-t border-line pt-3">
      <h3 className="font-medium">{t.peMpTitle}</h3>
      {st.isError || !s ? <p className="text-sm text-muted">{t.peMpUnavailable}</p> : <p className="text-sm">{s.required && !s.mp_active ? t.peMpNoMp : s.required ? t.peMpOn : t.peMpOff}</p>}
      {!q.isError && <p className="text-sm text-muted">{n > 0 ? fillNum(t.peMpPending, { n }, lang) : t.peMpNoPending}</p>}
      <Link href="/office/approvals" className="inline-flex min-h-11 items-center text-civic underline">{t.peMpOpen}</Link>
    </section>
  );
}
