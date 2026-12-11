"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { HelpIcon } from "@/components/help/HelpParts";
import QueryProvider from "@/components/QueryProvider";
import Badge from "@/components/ui/Badge";
import Button from "@/components/ui/Button";
import Card from "@/components/ui/Card";
import { cx } from "@/components/ui/cx";
import Dialog from "@/components/ui/Dialog";
import EmptyState from "@/components/ui/EmptyState";
import Textarea from "@/components/ui/Textarea";
import { useToast } from "@/components/ui/Toast";
import { useLang } from "@/components/ui/useLang";
import { useT } from "@/components/ui/useT";
import { REASON_MIN, validReason } from "@/lib/admin";
import { actionsFor, fetchModerationQueue, moderate, type ModAction, type QueueItem } from "@/lib/admin-api";
import { ApiError } from "@/lib/api-client";
import { fillNum, fmtDate, fmtNum } from "@/lib/format";

export default function ModerationQueue() {
  return <QueryProvider><QueueInner /></QueryProvider>;
}

const keyOf = (i: QueueItem) => `${i.kind}:${i.target_type}:${i.target_ref}`;

/** Moderation queue from /admin/moderation. Every decision needs a reason and is audited by the server. The queue shows excerpts of public content only. */
function QueueInner() {
  const t = useT();
  const lang = useLang();
  const toast = useToast();
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["moderation"], queryFn: fetchModerationQueue });
  const [open, setOpen] = useState<{ item: QueueItem; action: ModAction } | null>(null);
  const [reason, setReason] = useState("");
  const [err, setErr] = useState("");
  const [only, setOnly] = useState<QueueItem["kind"] | "all">("all");
  const label = (a: ModAction) => ({ hide: t.adActHide, dismiss: t.adActDismiss, publish: t.adActPublish, reject: t.adActReject }[a]);
  function close() { setOpen(null); setReason(""); setErr(""); }
  const decide = useMutation({
    mutationFn: () => moderate(open!.item, open!.action, reason),
    onSuccess: () => { toast("success", t.adDone); close(); void qc.invalidateQueries({ queryKey: ["moderation"] }); },
    onError: (e) => { close(); toast("error", e instanceof ApiError && e.status === 403 ? t.ofToastForbidden : t.ofToastFail); },
  });
  function confirm() {
    if (!validReason(reason)) { setErr(fillNum(t.adReasonRequired, { min: REASON_MIN }, lang)); return; }
    decide.mutate();
  }

  if (q.isPending) return <p role="status" className="text-muted">{t.exLoading}</p>;
  if (q.isError) {
    return (
      <div role="alert" className="flex flex-wrap items-center gap-3 rounded-xl border border-amber/60 bg-amber/10 p-3 text-sm">
        <p>{q.error instanceof ApiError && q.error.status === 403 ? t.ofToastForbidden : t.adLoadError}</p>
        <Button variant="secondary" onClick={() => void q.refetch()}>{t.exRetry}</Button>
      </div>
    );
  }
  // The counts and the filter work on the list the server sent (the oldest 50 at most); nothing else is fetched.
  const count = (k: QueueItem["kind"]) => q.data.filter((i) => i.kind === k).length;
  const groups = [
    { key: "all", label: t.b7ModAll, tile: t.b7ModInQueue, n: q.data.length, tint: "jk-sand" },
    { key: "report", label: t.adKind_report, tile: t.adKind_report, n: count("report"), tint: "jk-rose" },
    { key: "review", label: t.adKind_review, tile: t.adKind_review, n: count("review"), tint: "jk-amber-soft" },
  ] as const;
  const shown = only === "all" ? q.data : q.data.filter((i) => i.kind === only);
  return (
    <div className="space-y-4">
      <p className="jk-mint flex items-start gap-2 rounded-2xl p-4 text-sm font-medium"><HelpIcon name="shield" className="mt-0.5 size-5 shrink-0" />{t.adAiNeverDecides}</p>
      {q.data.length === 0 ? <EmptyState variant="officeEmpty" title={t.adEmptyTitle} body={t.adEmptyBody} /> : (
        <>
        <dl className="grid grid-cols-3 gap-2 sm:gap-3">
          {groups.map((g) => (
            <div key={g.key} className={`${g.tint} rounded-2xl p-3 sm:p-4`}>
              <dt className="text-sm font-medium">{g.tile}</dt>
              <dd className="text-2xl font-bold">{fmtNum(g.n, lang)}</dd>
            </div>
          ))}
        </dl>
        {q.data.length >= 50 && <p className="text-sm text-muted">{fillNum(t.b7ModCapped, { n: q.data.length }, lang)}</p>}
        <div role="group" aria-label={t.b7ModFilter} className="flex flex-wrap gap-2">
          {groups.map((g) => (
            <button key={g.key} type="button" aria-pressed={only === g.key} onClick={() => setOnly(g.key)} className={cx("min-h-11 rounded-full px-4 font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-civic", only === g.key ? "jk-seg-on bg-civic text-white" : "jk-sand")}>{g.label}</button>
          ))}
        </div>
        {shown.length === 0 && <p role="status" className="text-muted">{t.b7ModNone}</p>}
        <ul className="space-y-3">
          {shown.map((i) => (
            <li key={keyOf(i)}>
              <Card as="article" className="space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge tone={i.kind === "report" ? "warning" : "info"}>{t[`adKind_${i.kind}` as keyof typeof t] as string}</Badge>
                  <Badge tone="neutral">{t[`adType_${i.target_type}` as keyof typeof t] as string}</Badge>
                  <span className="text-sm text-muted">{i.target_ref}</span>
                </div>
                <p className="whitespace-pre-wrap break-words">{i.excerpt ?? t.adNoExcerpt}</p>
                <p className="text-sm text-muted">{fmtDate(i.oldest, lang)}</p>
                {i.kind === "report" && (
                  <div className="flex flex-wrap items-center gap-2"><span className="text-sm font-medium">{t.adRisk}:</span>
                    {i.reasons.map((r) => <Badge key={r} tone="warning" icon="⚠">{t[`adRC_${r}` as keyof typeof t] as string ?? r}</Badge>)}
                    <span className="text-sm">{fillNum(t.adReportCount, { n: i.report_count }, lang)}</span>
                  </div>
                )}
                <div className="flex flex-wrap gap-2">
                  {actionsFor(i.kind).map((a) => <Button key={a} variant={a === "publish" ? "success" : a === "reject" || a === "hide" ? "danger" : "secondary"} onClick={() => setOpen({ item: i, action: a })}>{label(a)}</Button>)}
                </div>
              </Card>
            </li>
          ))}
        </ul>
        </>
      )}
      <Dialog open={!!open} onClose={() => !decide.isPending && close()} busy={decide.isPending} title={fillNum(t.adDialogTitle, { action: open ? label(open.action) : "" }, lang)} description={t.adDialogBody}
        actions={<><Button variant="ghost" disabled={decide.isPending} onClick={close}>{t.adCancel}</Button><Button loading={decide.isPending} onClick={confirm}>{t.adConfirm}</Button></>}>
        <Textarea label={t.adReason} rows={3} maxLength={500} value={reason} error={err} onChange={(e) => { setReason(e.target.value); setErr(""); }} />
      </Dialog>
    </div>
  );
}
