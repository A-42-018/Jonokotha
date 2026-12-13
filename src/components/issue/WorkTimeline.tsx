"use client";
import { useQuery } from "@tanstack/react-query";
import type { ReactNode } from "react";
import QueryProvider from "@/components/QueryProvider";
import Badge from "@/components/ui/Badge";
import Button from "@/components/ui/Button";
import MediaGallery from "@/components/issue/MediaGallery";
import { useLang } from "@/components/ui/useLang";
import { useT } from "@/components/ui/useT";
import { fmtDate, fmtDay } from "@/lib/format";
import { ApiError } from "@/lib/api-client";
import { fetchIssueMedia, isVideo, type PublicMedia } from "@/lib/report-api";
import { fetchWorkProgress, stageLabel } from "@/lib/work-orders-api";

/**
 * What happened on the ground, for the citizen: which engineer office has it, each step with its date, and the before and
 * after photos once the MP office has checked and published them. No person is named.
 *
 * `official` is the office reply card and `older` holds the page's general "was it forwarded?" boxes and photo list. Without a
 * work order (most reports) the page shows those two as before. With one, the timeline takes their place, because the older
 * boxes say the office is not named and work may not have started.
 */
export default function WorkTimeline(props: Props) {
  return <QueryProvider><Inner {...props} /></QueryProvider>;
}

type Props = { refId: string; signedIn: boolean; official: ReactNode; older: ReactNode };

function Inner({ refId, signedIn, official, older }: Props) {
  const t = useT();
  const lang = useLang();
  const q = useQuery({ queryKey: ["work-progress", refId], queryFn: () => fetchWorkProgress(refId), retry: false });
  const steps = q.data ?? [];
  const last = steps[steps.length - 1];
  const media = useQuery({ queryKey: ["issue-media", refId, "work"], queryFn: () => fetchIssueMedia(refId), enabled: steps.length > 0, retry: false });
  // "Switched off" or "not found" means there is simply nothing to show; any other failure is said, with a way to try again.
  const failed = q.isError && !(q.error instanceof ApiError && q.error.status === 404);
  if (failed || steps.length === 0) {   // most reports have no work order
    return (
      <>
        {failed && (
          <div role="alert" className="jk-card space-y-2 p-4">
            <p>{t.wkcError}</p>
            <Button variant="secondary" onClick={() => void q.refetch()}>{t.wkcRetry}</Button>
          </div>
        )}
        {official}
        {older}
      </>
    );
  }
  const photos = (media.data ?? []).filter((m: PublicMedia) => m.url || (isVideo(m) && m.poster_url));
  const after = photos.filter((m) => !isVideo(m) && (m.phase === "completion" || m.phase === "progress"));
  const before = photos.filter((m) => !after.includes(m));
  const dead = last.current_stage === "declined" || last.current_stage === "cancelled";
  const open = !dead && last.current_stage !== "verified";
  const planned = [...steps].reverse().find((s) => s.scheduled_date)?.scheduled_date;
  return (
    <>
      <section aria-labelledby="wkc-h" className="jk-card space-y-4 p-4 sm:p-6">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 id="wkc-h" className="font-heading text-lg font-bold">{t.wkcTitle}</h2>
            <Badge tone={last.current_stage === "verified" ? "success" : "info"} className="px-3 py-1 text-sm">{stageLabel(t, last.current_stage)}</Badge>
          </div>
          <p className="text-ink-2">{t.wkcOffice}: <span className="font-medium">{last.agency_name}</span></p>
          {open && last.due_date && <p className="text-sm text-muted">{t.wkcExpected}: {fmtDay(last.due_date, lang)}</p>}
          {open && planned && <p className="text-sm text-muted">{t.wkcPlanned}: {fmtDay(planned, lang)}</p>}
        </div>
        <ol className="space-y-3 border-s-2 border-line ps-4">
          {steps.map((s, i) => (
            <li key={`${s.created_at}-${s.stage}-${i}`} className="relative">
              <span aria-hidden className="absolute -start-[1.4rem] top-1.5 size-3 rounded-full bg-leaf-strong" />
              <p className="font-medium">{stageLabel(t, s.stage)}</p>
              <p className="text-sm text-muted"><time dateTime={s.created_at}>{fmtDate(s.created_at, lang)}</time>{s.agency_name !== last.agency_name ? ` · ${s.agency_name}` : ""}</p>
              {s.note && <p className="whitespace-pre-wrap break-words text-sm">{s.note}</p>}
            </li>
          ))}
        </ol>
        {([[t.wkcBefore, before], [t.wkcAfter, after]] as const).map(([title, list]) => list.length > 0 && (
          <div key={title} className="space-y-2">
            <h3 className="font-medium">{title}</h3>
            <MediaGallery items={list} refId={refId} signedIn={signedIn} />
          </div>
        ))}
      </section>
      {official}
      {dead && older}
    </>
  );
}
