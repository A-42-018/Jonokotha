"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import MediaGallery from "@/components/issue/MediaGallery";
import QueryProvider from "@/components/QueryProvider";
import Button from "@/components/ui/Button";
import { Skeleton } from "@/components/ui/Skeleton";
import { useLang } from "@/components/ui/useLang";
import { useT } from "@/components/ui/useT";
import { fillNum } from "@/lib/format";
import { reviewMedia, type MediaChecklist } from "@/lib/office-api";
import { fetchIssueMedia, isVideo, type PublicMedia } from "@/lib/report-api";

type Reviewed = PublicMedia & { visibility?: string; moderation_status?: string };
const NONE: MediaChecklist = { no_bystanders: false, no_children: false, no_plates: false, sound_ok: false };

/** The case page of the office shows every ready photo and video of the case with its status, and lets staff approve for the office, approve for everyone (a video needs the four ticks) or reject (E5, E6). */
export default function MediaReview({ cref, readOnly = false }: { cref: string; readOnly?: boolean }) {
  return <QueryProvider><Inner cref={cref} readOnly={readOnly} /></QueryProvider>;
}

function Inner({ cref, readOnly }: { cref: string; readOnly: boolean }) {
  const t = useT();
  const lang = useLang();
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["issue-media", cref, "office"], queryFn: () => fetchIssueMedia(cref) });
  const [note, setNote] = useState<{ ok: boolean; text: string } | null>(null);
  const [ticks, setTicks] = useState<Record<string, MediaChecklist>>({});
  const save = useMutation({
    mutationFn: (a: { id: string; vis: "private" | "office" | "public"; status: "approved" | "rejected"; list?: MediaChecklist }) => reviewMedia(cref, a.id, a.vis, a.status, a.list),
    onSuccess: () => { setNote({ ok: true, text: t.omdDone }); void qc.invalidateQueries({ queryKey: ["issue-media", cref] }); },
    onError: () => setNote({ ok: false, text: t.omdFailed }),
  });
  const items = (q.data ?? []) as Reviewed[];
  const chip = (m: Reviewed) => (m.moderation_status === "approved" ? t.omdApproved : m.moderation_status === "rejected" ? t.omdRejected : t.omdPending);
  const vis = (m: Reviewed) => (m.visibility === "public" ? t.omdVisPublic : m.visibility === "office" ? t.omdVisOffice : t.omdVisPrivate);
  return (
    <section aria-labelledby="omd-h" className="space-y-3 jk-card p-4">
      <h2 id="omd-h" className="font-semibold text-slate-700">{t.omdTitle}</h2>
      <p className="text-xs text-muted">{t.omdLead}</p>
      {q.isPending ? <div role="status" aria-label={t.omdLoading}><Skeleton className="h-24 w-full" /></div>
        : q.isError ? <div role="alert" className="space-y-2"><p>{t.omdError}</p><Button variant="secondary" onClick={() => void q.refetch()}>{t.omdRetry}</Button></div>
        : items.length === 0 ? <p className="text-muted">{t.omdEmpty}</p>
        : (
          <ul className="space-y-4">
            {items.map((m, i) => {
              const list = ticks[m.id] ?? NONE;
              const all = list.no_bystanders && list.no_children && list.no_plates && list.sound_ok;
              const video = isVideo(m);
              return (
                <li key={m.id} className="space-y-2 border-t border-line pt-3 first:border-0 first:pt-0">
                  <p className="text-sm font-medium">{fillNum(video ? t.omdVideoLabel : t.omdPhotoLabel, { n: i + 1 }, lang)} <span className="ml-1 rounded bg-slate-100 px-2 py-0.5 text-xs">{chip(m)}</span> <span className="rounded bg-slate-100 px-2 py-0.5 text-xs">{vis(m)}</span></p>
                  <div className="max-w-md"><MediaGallery items={[m]} refId={cref} signedIn /></div>
                  {video && !readOnly && (
                    <fieldset className="space-y-1 text-sm">
                      <legend className="font-medium">{t.omdChecklistTitle}</legend>
                      {([["no_bystanders", t.omdCkBystanders], ["no_children", t.omdCkChildren], ["no_plates", t.omdCkPlates], ["sound_ok", t.omdCkSound]] as const).map(([k, label]) => (
                        <label key={k} className="flex min-h-11 items-center gap-2"><input type="checkbox" className="size-5" checked={list[k]} onChange={(e) => setTicks((s) => ({ ...s, [m.id]: { ...list, [k]: e.target.checked } }))} />{label}</label>
                      ))}
                    </fieldset>
                  )}
                  {!readOnly && <div className="flex flex-wrap gap-2">
                    <Button variant="secondary" loading={save.isPending} onClick={() => save.mutate({ id: m.id, vis: "office", status: "approved" })}>{t.omdApproveOffice}</Button>
                    <Button variant="success" loading={save.isPending} onClick={() => (video && !all ? setNote({ ok: false, text: t.omdNeedsChecklist }) : save.mutate({ id: m.id, vis: "public", status: "approved", list: video ? list : undefined }))}>{t.omdApprovePublic}</Button>
                    <Button variant="danger" loading={save.isPending} onClick={() => save.mutate({ id: m.id, vis: "private", status: "rejected" })}>{t.omdReject}</Button>
                  </div>}
                </li>
              );
            })}
          </ul>
        )}
      <div aria-live="polite">{note && <p role={note.ok ? "status" : "alert"} className={note.ok ? "text-sm text-leaf-strong" : "text-sm text-danger"}>{note.text}</p>}</div>
    </section>
  );
}
