import { demoOn } from "@/lib/demo-mode-server";
import { FLAGS_NT } from "@/lib/flags-nt";
import type { Dict, Lang } from "@/lib/i18n";
import { KIND_LABELS } from "@/lib/notice-rules";
import { pickText } from "@/lib/notices-board";
import { readBoard } from "@/lib/notices-api";
import NoticeStripView from "./NoticeStripLazy";
import type { StripItem } from "./NoticeStripView";

/**
 * A slim strip of the current notices for the top of the home and area pages (b-strip). It shows nothing at all unless the notices page switch is on
 * (or demo mode is) and there is at least one current notice: an empty strip would be noise, and it never invents one.
 * Urgent notices come first; withdrawn ones are left out.
 */
export default async function NoticeStrip({ t, lang, constituency }: { t: Dict; lang: Lang; constituency: string }) {
  const demo = await demoOn();
  if (!FLAGS_NT.homeNotices && !demo) return null;
  // Demo samples carry no area filter (they are labelled samples for the whole country).
  const read = await readBoard(demo ? { limit: 5, period: "current" } : { limit: 5, period: "current", constituency }).catch(() => null);
  if (!read || read.kind !== "ok") return null;
  const items: StripItem[] = read.data.items
    .filter((n) => n.state_label !== "withdrawn")
    .sort((a, b) => Number(b.is_urgent) - Number(a.is_urgent))
    .map((n) => {
      const title = pickText(lang, n.title_bn, n.title_en);
      return { ref: n.ref, title: title.text, lang: title.lang, kind: KIND_LABELS[n.kind]?.[lang] ?? n.kind, urgent: n.is_urgent, sample: n.is_demo };
    })
    .filter((n) => n.title);
  if (items.length === 0) return null;
  return <NoticeStripView lang={lang} items={items} labels={{ region: t.fpNsRegion, prev: t.fpNsPrev, next: t.fpNsNext, pause: t.fpNsPause, play: t.fpNsPlay, count: t.fpNsCount, all: t.fpNsAll, urgent: t.ntcUrgent, sample: t.ntcSample }} />;
}
