"use client";
import ReportContent from "@/components/ReportContent";
import { useLang } from "@/components/ui/useLang";
import { useT } from "@/components/ui/useT";
import { fillNum } from "@/lib/format";
import { isVideo, type PublicMedia } from "@/lib/report-api";

/** About how many MB a video uses, shown before anything loads ("tap to play, about N MB of data"). Never less than 0.1. */
export const videoMb = (bytes: number | null | undefined) => Math.max(0.1, Math.round((bytes ?? 0) / 100_000) / 10);

/**
 * Photos and videos of a case. A video is a poster with a native player: nothing loads before the tap (`preload="metadata"`), it plays inline on a
 * phone, and a plain link is the fallback when the browser cannot play the format. The caption is the video's description.
 */
export default function MediaGallery({ items, refId, signedIn }: { items: PublicMedia[]; refId: string; signedIn: boolean }) {
  const t = useT();
  const lang = useLang();
  const shown = items.filter((m) => m.url || (isVideo(m) && m.poster_url));
  return (
    <ul className="grid gap-3 sm:grid-cols-2">
      {shown.map((m, i) => (
        <li key={m.id} className="space-y-1">
          {isVideo(m) ? (
            <figure className="space-y-1">
              {m.url ? (
                <video controls playsInline preload="metadata" poster={m.poster_url ?? undefined} aria-label={m.caption || fillNum(t.mgVideoAlt, { n: i + 1 }, lang)}
                  aria-describedby={m.caption ? `mg-cap-${m.id}` : undefined} className="max-h-72 w-full rounded-lg bg-black object-contain">
                  <source src={m.url} type={m.mime_type ?? undefined} />
                  <a href={m.url} download>{t.mgDownload}</a>
                </video>
              ) : (
                <>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  {m.poster_url && <img src={m.poster_url} alt={m.caption || fillNum(t.mgVideoAlt, { n: i + 1 }, lang)} loading="lazy" className="h-40 w-full rounded-lg object-cover" />}
                  <p className="text-sm text-muted">{t.mgSample}</p>
                </>
              )}
              <figcaption className="text-sm text-muted">
                {m.duration_seconds ? fillNum(t.mgDuration, { sec: m.duration_seconds }, lang) : ""}
                {m.duration_seconds ? " · " : ""}
                {fillNum(t.mgPlay, { mb: videoMb(m.bytes) }, lang)}
                {m.has_audio === false ? ` · ${t.mgNoSound}` : ""}
              </figcaption>
              {m.caption && <p id={`mg-cap-${m.id}`} className="break-words text-sm">{m.caption}</p>}
            </figure>
          ) : (
            <>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={m.url ?? ""} alt={m.caption || fillNum(t.rxEvAlt, { n: i + 1 }, lang)} loading="lazy" className="h-40 w-full rounded-lg object-cover" />
              {m.caption && <p className="break-words text-sm">{m.caption}</p>}
            </>
          )}
          <ReportContent type="media" refId={m.id} signedIn={signedIn} next={`/issue/${refId}`} />
        </li>
      ))}
    </ul>
  );
}
