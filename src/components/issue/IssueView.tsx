import Link from "next/link";
import ResolutionFeedback from "@/components/issue/ResolutionFeedback";
import IssueActions from "@/components/issue/IssueActions";
import IssueMiniMap from "@/components/issue/IssueMiniMap";
import PlainSummary from "@/components/PlainSummary";
import IssueProgress from "@/components/issue/IssueProgress";
import IssueReplyNote from "@/components/issue/IssueReplyNote";
import OfficialResponse from "@/components/issue/OfficialResponse";
import AddEvidence from "@/components/issue/AddEvidence";
import MoreInfo from "@/components/issue/MoreInfo";
import ProgressEvidence from "@/components/issue/ProgressEvidence";
import ReferralStatus from "@/components/issue/ReferralStatus";
import WhoOpened from "@/components/issue/WhoOpened";
import WorkTimeline from "@/components/issue/WorkTimeline";
import Badge from "@/components/ui/Badge";
import TranslatedText from "@/components/ui/TranslatedText";
import PlannedPanel from "@/components/ui/PlannedPanel";
import ZoomImage from "@/components/ui/ZoomImage";
import StatusChip from "@/components/ui/StatusChip";
import { fill } from "@/components/ui/cx";
import { DEMO_PHOTOS } from "@/lib/demoPhotos";
import { fmtDate } from "@/lib/format";
import type { Dict, Lang } from "@/lib/i18n";
import type { ReferralInfo } from "@/lib/referral";
import type { CaseRecord } from "@/lib/types";

/** Where the report sits on the map: the public, approximate point, or a labelled sample point for a demo report saved without one. */
export type IssuePlace = { lat: number; lng: number; sample: boolean };

/** Public issue page body. Reads public fields only; ai.* and timeline notes are never rendered. */
export default function IssueView({ c, t, lang, signedIn = false, referral = null, place = null, work = false }: { c: CaseRecord; t: Dict; lang: Lang; signedIn?: boolean; referral?: ReferralInfo | null; place?: IssuePlace | null; work?: boolean }) {
  const photo = DEMO_PHOTOS[c.ref];
  const where = place ?? (photo?.at ? { ...photo.at, sample: true } : null);
  const description = <TranslatedText text={c.description} className="whitespace-pre-wrap break-words text-[1.0625rem] leading-relaxed" signedIn={signedIn} next={`/issue/${encodeURIComponent(c.ref)}`} />;
  const osm = where && `https://www.openstreetmap.org/?mlat=${where.lat}&mlon=${where.lng}#map=17/${where.lat}/${where.lng}`;
  // The general "was it forwarded?" boxes. With a work order the work timeline replaces them (see WorkTimeline).
  const official = <OfficialResponse t={t} lang={lang} />;
  const older = (
    <>
      <ReferralStatus timeline={c.timeline} referral={referral} t={t} lang={lang} />
      <ProgressEvidence refId={c.ref} signedIn={signedIn} />
      {c.status === "referred" && <p role="note" className="rounded-xl border border-amber/60 bg-amber/10 p-3 text-sm">{t.isReferredNote}</p>}
    </>
  );

  return (
    <div className="jk-ip mx-auto max-w-[66rem] space-y-4">
      <Link href="/area" className="inline-flex min-h-11 items-center gap-1.5 font-medium text-ink-2 hover:underline focus-visible:outline-2 focus-visible:outline-civic">
        <span aria-hidden>←</span>{t.ipBackArea}
      </Link>
      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-4 lg:grid-cols-[minmax(0,1fr)_20rem] lg:gap-5">
        <div className="space-y-4">
          <article className="jk-card space-y-5 p-4 sm:p-6">
            <header className="space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                <Badge tone="success" className="px-3 py-1 text-sm">{t.cats[c.category]}</Badge>
                <span className="jk-ip-ref rounded-full bg-slate-100 px-3 py-1 text-sm font-medium text-ink-2">
                  <span className="sr-only">{t.refId}: </span><span className="select-all">{c.ref}</span>
                </span>
                <span className="ms-auto"><StatusChip status={c.status} label={t.statuses[c.status]} /></span>
              </div>
              <h1 className="break-words font-heading text-2xl font-bold leading-snug text-brand-deep sm:text-[1.875rem]">{c.title}</h1>
              <p className="text-ink-2">
                <span className="break-words">{c.area || t.isNoArea}</span>
                <span aria-hidden> • </span>
                <span><span className="sr-only">{t.isReportedOn}: </span><time dateTime={c.createdAt}>{fmtDate(c.createdAt, lang)}</time></span>
              </p>
            </header>
            {photo ? (
              <div className="grid gap-4 sm:grid-cols-[minmax(0,0.95fr)_minmax(0,1fr)] sm:items-center">
                <figure className="space-y-1">
                  <div className="jk-ar-thumb relative aspect-[4/3] overflow-hidden rounded-xl bg-[#eef4ee]">
                    <ZoomImage src={photo.src} alt={photo.alt[lang]} width={640} height={480} decoding="async" className="absolute inset-0 size-full object-cover" buttonClassName="absolute inset-0 block" />
                  </div>
                  <figcaption className="text-xs text-muted">
                    <a href={photo.source} target="_blank" rel="noopener noreferrer" className="underline">{fill(t.ipPhotoBy, { author: photo.author, licence: photo.licence })}<span className="sr-only"> ({t.shNewTab})</span></a>
                  </figcaption>
                </figure>
                {description}
              </div>
            ) : description}
            <IssueProgress c={c} t={t} lang={lang} referral={referral} />
            <PlainSummary t={t} page="tracking" originalHref="/help" compact />
            {c.status === "received" && <IssueReplyNote t={t} lang={lang} constituencyId={c.constituencyId} category={c.category} />}
          </article>
          {work ? <WorkTimeline refId={c.ref} signedIn={signedIn} official={official} older={older} /> : <>{official}{older}</>}
          {signedIn && c.status !== "resolved" && <AddEvidence refId={c.ref} signedIn={signedIn} />}
          {c.statusDetail === "needs_information" && <MoreInfo refId={c.ref} signedIn={signedIn} />}
          {c.status === "resolved" && signedIn && <ResolutionFeedback refId={c.ref} />}
        </div>
        <div className="space-y-4">
          <IssueActions refId={c.ref} title={c.title} signedIn={signedIn} />
          <section aria-labelledby="ip-place" className="jk-card space-y-3 p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 id="ip-place" className="font-heading text-lg font-bold">{t.ipPlace}</h2>
              {osm && (
                <a href={osm} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center gap-1 text-sm font-medium text-civic hover:underline">
                  {t.ipBigger}<span aria-hidden>↗</span><span className="sr-only"> ({t.shNewTab})</span>
                </a>
              )}
            </div>
            {where && <IssueMiniMap lat={where.lat} lng={where.lng} label={t.ipMapAria} />}
            <p className="break-words font-medium">{c.area || t.isNoArea}</p>
            <p className="text-sm text-muted">{where ? t.ipApprox : t.arNoPlace}</p>
          </section>
          {signedIn && <WhoOpened refId={c.ref} />}
          {signedIn && <PlannedPanel as="h3" title={t.rxStillTitle} body={t.rxStillBody} />}
          <p className="text-sm text-muted">{t.isOfficialNote}</p>
        </div>
      </div>
    </div>
  );
}
