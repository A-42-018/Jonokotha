"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import QueryProvider from "@/components/QueryProvider";
import AsyncBlock from "@/components/ui/AsyncBlock";
import Badge, { type BadgeTone } from "@/components/ui/Badge";
import Button from "@/components/ui/Button";
import Card from "@/components/ui/Card";
import EmptyState from "@/components/ui/EmptyState";
import PlannedPanel from "@/components/ui/PlannedPanel";
import { useLang } from "@/components/ui/useLang";
import { useT } from "@/components/ui/useT";
import { ApiError } from "@/lib/api-client";
import { featureStatus } from "@/lib/capability";
import { fillNum, fmtDay } from "@/lib/format";
import { decideThemeDraft, fetchOfficeThemes, generateThemeDrafts, type GenerateResult, type OfficeTheme } from "@/lib/themes/api";
import SourceList from "./SourceList";
import AiSuggestionNote from "@/components/ui/AiSuggestionNote";

/** Staff screen (WP 11): draft themes from the public texts, read each with its sources, then approve, reject or withdraw. The database checks the role and writes an audit row. */
export default function ThemesOffice(props: { constituency: string }) {
  return <QueryProvider><Inner {...props} /></QueryProvider>;
}

const TONE: Record<OfficeTheme["status"], BadgeTone> = { draft: "warning", approved: "success", rejected: "neutral", withdrawn: "neutral" };

function Inner({ constituency }: { constituency: string }) {
  const t = useT();
  const qc = useQueryClient();
  const live = featureStatus("voiceThemes") === "live";
  const key = ["office-themes", constituency];
  const q = useQuery({ queryKey: key, queryFn: () => fetchOfficeThemes(constituency), enabled: live });
  const [note, setNote] = useState<string | null>(null);
  const gen = useMutation({
    mutationFn: () => generateThemeDrafts(constituency),
    onSuccess: (r: GenerateResult) => {
      setNote(r.reason === "too_few" ? t.vtOfTooFew : r.reason === "no_themes" ? t.vtOfNoThemes : [fillNum(t.vtOfCreated, { n: r.created }, lang), r.fallback_reason ? t.vtOfFallback : ""].filter(Boolean).join(" "));
      void qc.invalidateQueries({ queryKey: key });
    },
    onError: (e) => setNote(e instanceof ApiError && e.code === "forbidden" ? t.vtOfForbidden : t.vtActionError),
  });
  const lang = useLang();
  if (!live) return <PlannedPanel title={t.vtPlannedTitle} body={t.vtPlannedBody} />;
  const state: Record<OfficeTheme["status"], string> = { draft: t.vtStDraft, approved: t.vtStApproved, rejected: t.vtStRejected, withdrawn: t.vtStWithdrawn };
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <Button loading={gen.isPending} onClick={() => gen.mutate()}>{gen.isPending ? t.vtOfGenerating : t.vtOfGenerate}</Button>
        {q.data && <span className="text-sm text-muted">{fillNum(t.vtItemsSeen, { n: q.data.items }, lang)}</span>}
      </div>
      <AiSuggestionNote t={t} />
      {note && <p role="status" className="rounded-xl border border-civic/30 bg-civic/5 p-3">{note}</p>}
      <AsyncBlock pending={q.isPending} error={q.error} onRetry={() => void q.refetch()}>
        {q.data && q.data.themes.length === 0 ? <EmptyState variant="officeEmpty" title={t.vtOfEmptyTitle} body={t.vtOfEmptyBody} /> : q.data && (
          <ul className="space-y-4">
            {q.data.themes.map((th) => (
              <li key={th.ref}>
                <Card as="article" title={th.title} headingAs="h2">
                  <div className="mb-2 flex flex-wrap items-center gap-2">
                    <Badge tone={TONE[th.status]}>{state[th.status]}</Badge>
                    <Badge tone="info" icon="◇">{th.method === "ai" ? t.vtAiLabel.split(",")[0] : t.vtBaselineLabel.split(".")[0]}</Badge>
                    {th.model && <span className="text-sm text-muted">{fillNum(t.vtModel, { model: th.model }, lang)}</span>}
                    {th.edited && <Badge tone="neutral">{t.vtEdited}</Badge>}
                  </div>
                  <p className="mb-2 break-words" lang={th.lang}>{th.summary}</p>
                  <p className="mb-3 text-sm text-muted">{fillNum(t.vtMade, { date: fmtDay(th.generated_at, lang) }, lang)}{th.review_note ? ` · ${th.review_note}` : ""}</p>
                  <SourceList sources={th.sources} />
                  <Decide theme={th} onDone={(s) => { setNote(fillNum(t.vtDone, { state: state[s as OfficeTheme["status"]] ?? s }, lang)); void qc.invalidateQueries({ queryKey: key }); }} onFail={(e) => setNote(errorText(e, t))} />
                </Card>
              </li>
            ))}
          </ul>
        )}
      </AsyncBlock>
    </div>
  );
}

function errorText(e: unknown, t: ReturnType<typeof useT>): string {
  if (e instanceof ApiError) {
    if (e.code === "forbidden") return t.vtOfForbidden;
    if (e.fieldErrors.summary === "unsupported") return t.vtUnsupported;
    if (e.fieldErrors.sources || e.fieldErrors._ === "sources") return t.vtSourcesFew;
    if (e.fieldErrors.note) return t.vtNoteNeed;
  }
  return t.vtActionError;
}

function Decide({ theme, onDone, onFail }: { theme: OfficeTheme; onDone: (status: string) => void; onFail: (e: unknown) => void }) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState(theme.title);
  const [summary, setSummary] = useState(theme.summary);
  const [reason, setReason] = useState("");
  const m = useMutation({
    mutationFn: (decision: "approve" | "reject" | "withdraw") => decideThemeDraft(theme.ref, { decision, ...(reason.trim() ? { note: reason.trim() } : {}), ...(decision === "approve" && (title !== theme.title || summary !== theme.summary) ? { title, summary } : {}) }),
    onSuccess: (r) => onDone(r.status),
    onError: onFail,
  });
  if (theme.status === "rejected" || theme.status === "withdrawn") return null;
  const id = `th-${theme.ref}`;
  return (
    <div className="mt-3 space-y-3">
      {theme.status === "draft" && (
        <>
          <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="min-h-11 text-civic underline">{t.vtEditText}</button>
          {open && (
            <div className="space-y-2">
              <label htmlFor={`${id}-t`} className="block text-sm font-medium">{t.vtFieldTitle}</label>
              <input id={`${id}-t`} value={title} maxLength={140} onChange={(e) => setTitle(e.target.value)} className="min-h-11 w-full rounded-xl border border-line px-3" />
              <label htmlFor={`${id}-s`} className="block text-sm font-medium">{t.vtFieldSummary}</label>
              <textarea id={`${id}-s`} value={summary} maxLength={600} rows={3} onChange={(e) => setSummary(e.target.value)} className="w-full rounded-xl border border-line px-3 py-2" />
            </div>
          )}
        </>
      )}
      <label htmlFor={`${id}-n`} className="block text-sm font-medium">{t.vtNote}</label>
      <input id={`${id}-n`} value={reason} maxLength={300} onChange={(e) => setReason(e.target.value)} className="min-h-11 w-full rounded-xl border border-line px-3" />
      <div className="flex flex-wrap gap-2">
        {theme.status === "draft" && <Button variant="success" loading={m.isPending} onClick={() => m.mutate("approve")}>{t.vtApprove}</Button>}
        {theme.status === "draft" && <Button variant="danger" disabled={m.isPending} onClick={() => m.mutate("reject")}>{t.vtReject}</Button>}
        {theme.status === "approved" && <Button variant="secondary" loading={m.isPending} onClick={() => m.mutate("withdraw")}>{t.vtWithdraw}</Button>}
      </div>
    </div>
  );
}
