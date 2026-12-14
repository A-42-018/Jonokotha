"use client";
import Link from "next/link";
import { useEffect, useState, type ComponentType } from "react";
import { whenIdle } from "@/components/ui/whenIdle";
import type { Lang } from "@/lib/i18n";
import type { StripItem, StripLabels } from "./NoticeStripView";

type Props = { items: StripItem[]; labels: StripLabels; lang: Lang };

/** The strip's moving parts (previous, next, pause, the timer) load once the page is idle (a plain `import()`), outside the first-load JavaScript
 * (tests/e2e/perf.spec.ts). Until then the same box shows the first notice and the link to all of them, so nothing jumps when the rest arrives. */
export default function NoticeStripLazy(props: Props) {
  const [View, setView] = useState<ComponentType<Props> | null>(null);
  useEffect(() => {
    let off = false;
    const cancel = whenIdle(() => void import("./NoticeStripView").then((m) => { if (!off) setView(() => m.default); }, () => { /* offline: the first notice stays */ }));
    return () => { off = true; cancel(); };
  }, []);
  if (View) return <View {...props} />;
  const { items, labels } = props;
  const n = items[0];
  return (
    <section role="region" aria-label={labels.region} className="jk-notice-strip max-md:hidden flex flex-wrap items-center gap-x-3 gap-y-1 rounded-2xl border border-civic/30 bg-civic/5 px-3 py-0.5 md:mb-4">
      <p className="flex min-w-0 flex-1 basis-60 flex-wrap items-center gap-x-2 gap-y-1">
        {n.urgent && <span className="rounded-full bg-danger px-2 py-0.5 text-xs font-bold text-white">{labels.urgent}</span>}
        <span className="text-sm text-muted">{n.kind}</span>
        <Link href={`/notices/${n.ref}`} lang={n.lang} className="inline-flex min-h-9 min-w-0 items-center font-semibold text-civic underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-civic">
          <span className="line-clamp-2">{n.title}</span>
        </Link>
      </p>
      <div className="flex items-center gap-1">
        <Link href="/notices" className="inline-flex min-h-9 items-center px-2 text-sm font-medium text-civic underline">{labels.all}</Link>
      </div>
    </section>
  );
}
