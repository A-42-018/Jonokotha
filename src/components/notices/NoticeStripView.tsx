"use client";
import Link from "next/link";
import { useEffect, useState, useSyncExternalStore } from "react";
import { fmtNum } from "@/lib/format";
import type { Lang } from "@/lib/i18n";

export interface StripItem { ref: string; title: string; lang: "bn" | "en"; kind: string; urgent: boolean; sample: boolean }
export interface StripLabels { region: string; prev: string; next: string; pause: string; play: string; count: string; all: string; urgent: string; sample: string }

const EVERY_MS = 7000;
const QUERY = "(prefers-reduced-motion: reduce)";
const watchMotion = (cb: () => void) => { const m = window.matchMedia(QUERY); m.addEventListener("change", cb); return () => m.removeEventListener("change", cb); };

/**
 * The notice strip (b-strip), tablet and desktop only, kept slim and close to the hero (a 16px gap below it, instead of the page block gap): one current notice at a time with previous, next and a pause button. It starts paused for a person whose device asks for
 * less motion, and it never animates: the text is replaced, not slid. While it is playing it does not announce changes; paused, it does.
 */
export default function NoticeStripView({ items, labels, lang }: { items: StripItem[]; labels: StripLabels; lang: Lang }) {
  const [i, setI] = useState(0);
  // On the server and before the page is hydrated we assume reduced motion, so nothing moves until the browser says it is fine.
  const reduce = useSyncExternalStore(watchMotion, () => window.matchMedia(QUERY).matches, () => true);
  const [chosen, setChosen] = useState<boolean | null>(null);
  const many = items.length > 1;
  const playing = many && (chosen ?? !reduce);

  useEffect(() => {
    if (!playing) return;
    const id = setInterval(() => setI((n) => (n + 1) % items.length), EVERY_MS);
    return () => clearInterval(id);
  }, [playing, items.length]);

  const n = items[Math.min(i, items.length - 1)];
  const btn = "inline-flex min-h-9 min-w-9 items-center justify-center gap-1 rounded-full border border-line/50 bg-white px-2.5 text-sm font-semibold text-foreground hover:border-civic focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-civic";
  return (
    <section role="region" aria-label={labels.region} className="jk-notice-strip max-md:hidden flex flex-wrap items-center gap-x-3 gap-y-1 rounded-2xl border border-civic/30 bg-civic/5 px-3 py-0.5 md:mb-4">
      <p aria-live={playing ? "off" : "polite"} className="flex min-w-0 flex-1 basis-60 flex-wrap items-center gap-x-2 gap-y-1">
        {n.urgent && <span className="rounded-full bg-danger px-2 py-0.5 text-xs font-bold text-white">{labels.urgent}</span>}
        <span className="text-sm text-muted">{n.kind}</span>
        <Link href={`/notices/${n.ref}`} lang={n.lang} className="inline-flex min-h-9 min-w-0 items-center font-semibold text-civic underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-civic">
          <span className="line-clamp-2">{n.title}</span>
        </Link>
      </p>
      <div className="flex items-center gap-1">
        {many && (
          <>
            <span className="px-1 text-sm text-muted" aria-hidden>{fmtNum(i + 1, lang)}/{fmtNum(items.length, lang)}</span>
            <span className="sr-only">{labels.count.replace("{n}", fmtNum(i + 1, lang)).replace("{total}", fmtNum(items.length, lang))}</span>
            <button type="button" className={btn} aria-label={labels.prev} onClick={() => setI((x) => (x - 1 + items.length) % items.length)}><span aria-hidden>←</span></button>
            <button type="button" className={btn} aria-label={labels.next} onClick={() => setI((x) => (x + 1) % items.length)}><span aria-hidden>→</span></button>
            <button type="button" className={btn} aria-pressed={!playing} onClick={() => setChosen(!playing)}>{playing ? labels.pause : labels.play}</button>
          </>
        )}
        <Link href="/notices" className="inline-flex min-h-9 items-center px-2 text-sm font-medium text-civic underline">{labels.all}</Link>
      </div>
    </section>
  );
}
