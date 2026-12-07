"use client";
import Link from "next/link";
import { useState } from "react";
import { fillNum } from "@/lib/format";
import { uploadPhotosTracked } from "@/lib/report-api";
import type { Dict, Lang } from "@/lib/i18n";
import type { Emergency } from "@/lib/types";
import Button, { buttonClass } from "./ui/Button";
import { cx } from "./ui/cx";
import SentTimeline from "./report/SentTimeline";
import ReceiptCard from "@/components/receipt/ReceiptCard";
import { useShare } from "./ui/useShare";

export default function ReportSuccess({ t, lang, refId, constituencyId, category, failedPhotos = [], emergency, onAnother }: { t: Dict; lang: Lang; refId: string; constituencyId?: string; category?: string; failedPhotos?: { blob: Blob; caption: string }[]; emergency?: Emergency; onAnother: () => void }) {
  // Photos that did not go through are kept in memory; the retry sends exactly those and says how many are still left.
  const [left, setLeft] = useState(failedPhotos);
  const [retrying, setRetrying] = useState(false);
  const [allSent, setAllSent] = useState(false);
  async function retry() {
    setRetrying(true);
    const still = await uploadPhotosTracked(refId, left);
    setLeft(still);
    setAllSent(still.length === 0);
    setRetrying(false);
  }
  const { copy, share } = useShare(t, `/issue/${refId}`, t.sentTitle);

  const copyBtn = "inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-xl border border-line/50 bg-white px-3 text-sm font-semibold text-foreground hover:border-civic focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-civic";

  const heading = (
    <div className="flex flex-col items-center gap-4 text-center lg:flex-row lg:items-center lg:text-start">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img decoding="async" src="/illustrations/spot-report-sent.svg" alt="" className="jk-sn-art size-32 shrink-0 rounded-full bg-[#f3eedf] object-contain p-2 lg:size-36" />
      <div className="space-y-2">
        <h1 className="jk-h1 jk-sn-title text-brand-deep">{t.sentTitle}</h1>
        <p className="text-ink-2">{t.successBody}</p>
      </div>
    </div>
  );

  const number = (
    <div className="jk-sn-ref flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-civic/40 bg-[#e9f5ef] px-4 py-3 text-start">
      <div className="min-w-0">
        <p className="text-sm text-ink-2">{t.refId}</p>
        <p className="select-all whitespace-nowrap font-heading text-2xl font-bold tracking-wide" dir="ltr">{refId}</p>
      </div>
      <div className="flex shrink-0 flex-wrap gap-2">
        <button type="button" onClick={() => void copy(refId)} aria-label={t.copyRef} className={copyBtn}>
          <svg aria-hidden viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round"><rect x="8" y="8" width="12" height="12" rx="2" /><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2" /></svg>
          <span aria-hidden>{t.snCopy}</span>
        </button>
        <button type="button" onClick={() => void share()} className={copyBtn}>
          <svg aria-hidden viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="18" cy="5" r="2.5" /><circle cx="6" cy="12" r="2.5" /><circle cx="18" cy="19" r="2.5" /><path d="m8.2 10.8 7.6-4.4M8.2 13.2l7.6 4.4" /></svg>
          {t.snShare}
        </button>
      </div>
    </div>
  );

  const actions = (
    <div className="flex flex-col gap-3 sm:flex-row">
      <Link href={`/issue/${refId}`} className={cx(buttonClass(), "jk-cta jk-cta-green flex-1 gap-2 rounded-full")}>{t.snProgress}<span aria-hidden>→</span></Link>
      <Button variant="secondary" onClick={onAnother} className="flex-1 rounded-full">{t.snAnother}</Button>
    </div>
  );

  return (
    // Wider than the narrow report column on desktop, so the receipt can sit beside the rest.
    <div className="relative lg:left-1/2 lg:w-[min(66rem,calc(100vw-4rem))] lg:-translate-x-1/2">
      {/* One receipt in the DOM: on phones it follows the number; on desktop the grid puts it in the right column beside both halves. */}
      <div className="jk-card grid gap-5 p-5 sm:p-8 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)] lg:grid-rows-[auto_1fr] lg:gap-x-8">
        <div className="space-y-5 lg:col-start-1 lg:row-start-1">
          {emergency && (
            // Fixed guidance from the server, shown as given and above everything else (docs/api-v1.md, imminent harm).
            <div role="alert" className="rounded-xl border-2 border-danger bg-white p-4 text-start">
              <p className="font-semibold text-danger">{emergency.guidance[lang]}</p>
              <p className="mt-1 text-lg font-semibold">{emergency.numbers.join(" · ")}</p>
            </div>
          )}
          {heading}
          {left.length > 0 && (
            <div role="status" className="space-y-2 rounded-xl border border-amber/60 bg-amber/10 p-3 text-sm">
              <p>{t.sentPhotosFailed}</p>
              <p>{fillNum(t.rxRetryLeft, { n: left.length }, lang)}</p>
              <Button variant="secondary" loading={retrying} onClick={() => void retry()}>{retrying ? t.rxRetrying : t.rxRetry}</Button>
            </div>
          )}
          {allSent && <p role="status" className="text-sm text-leaf-strong">{t.rxRetryDone}</p>}
          {number}
        </div>
        <div className="lg:col-start-2 lg:row-span-2 lg:row-start-1"><ReceiptCard reportRef={refId} panel /></div>
        <div className="space-y-5 lg:col-start-1 lg:row-start-2">
          <SentTimeline t={t} lang={lang} constituencyId={constituencyId} category={category} />
          {actions}
        </div>
      </div>
    </div>
  );
}
