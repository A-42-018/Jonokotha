"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import Badge from "@/components/ui/Badge";
import Button from "@/components/ui/Button";
import Textarea from "@/components/ui/Textarea";
import { useToast } from "@/components/ui/Toast";
import { useT } from "@/components/ui/useT";
import { fetchOutcome, meetingStarted, saveOutcome, withdrawOutcome } from "@/lib/event-outcome-api";
import { saveError } from "./Boundary";

/** What was decided at a meeting: write it, publish it on the meeting's page, or take it back. Only a published meeting that has started. */
export default function EventOutcomeOffice({ event, startsAt }: { event: string; startsAt: string }) {
  const t = useT();
  const toast = useToast();
  const qc = useQueryClient();
  const key = ["event-outcome", event];
  const started = meetingStarted(startsAt);
  const q = useQuery({ queryKey: key, queryFn: () => fetchOutcome(event), retry: false, enabled: started });
  const [decided, setDecided] = useState<string | null>(null);
  const [follow, setFollow] = useState<string | null>(null);
  const [err, setErr] = useState("");
  const save = useMutation({
    mutationFn: (publish: boolean) => saveOutcome(event, { decided: (decided ?? q.data?.outcome?.decided ?? "").trim(), follow_up: (follow ?? q.data?.outcome?.follow_up ?? "").trim() || undefined, publish }),
    onSuccess: (r, publish) => { toast(r.approval_required ? "info" : "success", r.approval_required ? t.fpOcWaits : publish ? t.fpOcPublished : t.fpOcSaved); void qc.invalidateQueries({ queryKey: key }); },
    onError: (e) => toast("error", saveError(t, e)),
  });
  const withdraw = useMutation({ mutationFn: () => withdrawOutcome(event), onSuccess: () => { toast("success", t.fpOcSaved); void qc.invalidateQueries({ queryKey: key }); }, onError: (e) => toast("error", saveError(t, e)) });
  if (!started) return <p className="text-sm text-muted">{t.fpOcNotStarted}</p>;
  if (q.isPending || q.isError || !q.data.available) return null;
  const cur = q.data.outcome;
  const text = decided ?? cur?.decided ?? "";
  const submit = (publish: boolean) => { if (text.trim().length < 10) { setErr(t.owSaveFailed); return; } setErr(""); save.mutate(publish); };
  return (
    <section aria-label={t.fpOcTitle} className="space-y-2 rounded-xl bg-slate-50 p-3">
      <div className="flex flex-wrap items-center gap-2">
        <h4 className="font-medium">{t.fpOcTitle}</h4>
        {cur && <Badge tone={cur.status === "published" ? "info" : "neutral"}>{cur.status === "published" ? t.fpOcPublished : t.fpOcDraft}</Badge>}
      </div>
      <p className="text-sm text-muted">{t.fpOcLead}</p>
      <form className="space-y-2" onSubmit={(e) => { e.preventDefault(); submit(false); }}>
        <Textarea label={t.fpOcDecided} value={text} onChange={(e) => setDecided(e.target.value)} rows={4} maxLength={1500} error={err || undefined} />
        <Textarea label={t.fpOcFollowUp} value={follow ?? cur?.follow_up ?? ""} onChange={(e) => setFollow(e.target.value)} rows={2} maxLength={500} optional />
        <div className="flex flex-wrap gap-2">
          <Button type="submit" variant="secondary" disabled={save.isPending}>{t.fpOcSaveDraft}</Button>
          <Button type="button" disabled={save.isPending} onClick={() => submit(true)}>{t.fpOcPublish}</Button>
          {cur?.status === "published" && <Button type="button" variant="ghost" disabled={withdraw.isPending} onClick={() => withdraw.mutate()}>{t.fpOcWithdraw}</Button>}
        </div>
      </form>
    </section>
  );
}
